"""The WebSocket: who receives what, who counts as online, and what happens without Redis."""

import json
from datetime import timedelta
from unittest.mock import patch

from asgiref.sync import async_to_sync, sync_to_async
from asgiref.testing import ApplicationCommunicator
from channels_redis.core import RedisChannelLayer
from django.conf import settings
from django.test import SimpleTestCase, TransactionTestCase
from django.utils import timezone
from rest_framework.test import APIClient

from chat import live
from chat.consumers import LiveConsumer
from chat.models import LiveConnection, Message
from users.enums import Roles
from users.models import Role, Staff
from users.tests_app_api import API, PASSWORD, make_staff

ROLES = (Roles.BASLYK, Roles.SATYJY, Roles.KASSIR, Roles.ISGARLER_BOLUMI)


class Socket(ApplicationCommunicator):
    """A WebSocket client; the one in channels.testing needs the daphne server installed."""

    def __init__(self, token):
        scope = {"type": "websocket", "path": "/ws/chat", "query_string": f"token={token}".encode(),
                 "headers": [], "subprotocols": []}
        super().__init__(LiveConsumer.as_asgi(), scope)

    async def connect(self):
        await self.send_input({"type": "websocket.connect"})
        return (await self.receive_output(timeout=2))["type"] == "websocket.accept"

    async def receive_json_from(self, timeout=1):
        event = await self.receive_output(timeout)
        assert event["type"] == "websocket.send", event
        return json.loads(event["text"])

    async def disconnect(self):
        await self.send_input({"type": "websocket.disconnect", "code": 1000})
        await self.wait(2)


class LiveTests(TransactionTestCase):
    def setUp(self):
        for name in ROLES:  # a TransactionTestCase may start without the seeded roles
            Role.objects.get_or_create(name=name, defaults={"panel": {"Baslyk": "BOSS", "Satyjy": "SATYJY", "Kassir": "KASSIR"}.get(name, "HR")})
        self.boss = make_staff("live_boss", Roles.BASLYK, first_name="Döwran")
        self.seller = make_staff("live_seller", Roles.SATYJY, first_name="Merdan")
        self.other = make_staff("live_hr", Roles.ISGARLER_BOLUMI, first_name="Gözel")

    def token(self, staff):
        return APIClient().post(f"{API}/auth/login", {"username": staff.username, "password": PASSWORD}, format="json").data["token"]

    def api(self, staff, method, path, data=None):
        client = APIClient()
        client.force_authenticate(Staff.objects.get(pk=staff.pk))
        return getattr(client, method)(API + path, data, format="json")

    async def open(self, staff):
        ws = Socket(await sync_to_async(self.token)(staff))
        self.assertTrue(await ws.connect())
        return ws

    async def next(self, ws, kind):
        """The next event of one kind; presence of others may come in between."""
        for _ in range(10):
            event = await ws.receive_json_from(timeout=2)
            if event["type"] == kind:
                return event
        self.fail(f"no {kind}")

    async def quiet(self, ws, kind):
        while not await ws.receive_nothing(timeout=0.15):
            self.assertNotEqual((await ws.receive_json_from())["type"], kind)

    def run_live(self, steps):
        async_to_sync(steps)()

    def test_direct_message_reaches_only_the_two_people(self):
        async def steps():
            boss, seller, other = [await self.open(p) for p in (self.boss, self.seller, self.other)]
            res = await sync_to_async(self.api)(self.boss, "post", f"/chat/channels/dm-{self.seller.pk}/messages", {"text": "Salam"})
            self.assertEqual(res.status_code, 200)
            got = await self.next(seller, "notification")
            self.assertEqual(got["notification"]["body"], "Salam")
            got = await self.next(seller, "message")
            self.assertEqual((got["channelId"], got["message"]["text"], got["message"]["senderId"]), (f"dm-{self.boss.pk}", "Salam", str(self.boss.pk)))
            self.assertEqual((await self.next(boss, "message"))["channelId"], f"dm-{self.seller.pk}")
            await self.quiet(other, "message")
            await sync_to_async(self.api)(self.seller, "get", f"/chat/channels/dm-{self.boss.pk}/messages")
            self.assertEqual((await self.next(seller, "unread"))["unreadCount"], 0)
            for ws in (boss, seller, other):
                await ws.disconnect()

        self.run_live(steps)

    def test_group_message_reaches_its_members(self):
        async def steps():
            seller, other = await self.open(self.seller), await self.open(self.other)
            await sync_to_async(self.api)(self.boss, "post", "/chat/channels/ch-cashier/messages", {"text": "Kassa"})
            self.assertEqual((await self.next(seller, "message"))["channelId"], "ch-cashier")
            await self.quiet(other, "message")
            await seller.disconnect()
            await other.disconnect()

        self.run_live(steps)

    def test_online_ends_with_the_last_tab(self):
        fresh = lambda: Staff.objects.get(pk=self.seller.pk).is_online

        async def steps():
            boss = await self.open(self.boss)
            first, second = await self.open(self.seller), await self.open(self.seller)
            self.assertTrue(await sync_to_async(fresh)())
            await first.disconnect()
            self.assertTrue(await sync_to_async(fresh)())
            await second.disconnect()
            self.assertFalse(await sync_to_async(fresh)())
            seen = []
            while not await boss.receive_nothing(timeout=0.15):
                event = await boss.receive_json_from()
                if event.get("staffId") == str(self.seller.pk):
                    seen.append((event["online"], event["onlineCount"]))
            self.assertEqual(seen, [(True, 2), (True, 2), (True, 2), (False, 1)])
            await boss.disconnect()

        self.run_live(steps)
        self.assertFalse(LiveConnection.objects.exists())
        self.api_token_touch()
        self.assertTrue(fresh())  # any later request counts as being back

    def api_token_touch(self):
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.token(self.seller)}")
        client.get(f"{API}/auth/me")

    def test_wrong_or_ended_login_is_refused(self):
        async def steps():
            ended = await sync_to_async(self.token)(self.seller)
            await sync_to_async(self.seller.end_sessions)()
            for token in ("", "x", "%00", ended):
                self.assertFalse(await Socket(token).connect(), token)

        self.run_live(steps)

    def test_connection_closes_when_the_person_is_switched_off(self):
        async def steps():
            ws = await self.open(self.seller)
            await sync_to_async(Role.objects.filter(name=Roles.SATYJY).update)(is_enabled=False)
            for _ in range(6):
                event = await ws.receive_output(timeout=3)
                if event["type"] == "websocket.close":
                    self.assertEqual(event["code"], 4401)
                    return
            self.fail("still open")

        with patch.object(live, "HEARTBEAT", 0.1):
            self.run_live(steps)

    def test_messages_are_saved_when_the_live_service_is_down(self):
        LiveConnection.objects.create(staff=self.seller, channel="x", seen_at=timezone.now())
        with patch("chat.live.get_channel_layer") as layer, self.assertLogs("chat.live", "WARNING"):
            layer.return_value.group_send.side_effect = ConnectionError("no redis")
            res = self.api(self.boss, "post", f"/chat/channels/dm-{self.seller.pk}/messages", {"text": "Salam"})
        self.assertEqual((res.status_code, Message.objects.count()), (200, 1))

    def test_connections_left_by_a_crash_do_not_count(self):
        LiveConnection.objects.create(staff=self.seller, channel="x", seen_at=timezone.now() - timedelta(minutes=5))
        self.assertEqual(live.connected_ids(), set())


class RedisTests(SimpleTestCase):
    def test_a_quiet_connection_is_not_closed(self):
        """Redis must be allowed to stay silent longer than one wait for a message."""
        self.assertGreater(settings.REDIS_READ_TIMEOUT, RedisChannelLayer.brpop_timeout)
