"""ws/chat?token=<the login token>: the server talks, the app only listens."""

import asyncio
from urllib.parse import parse_qs

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncJsonWebsocketConsumer
from rest_framework.exceptions import APIException
from rest_framework_simplejwt.exceptions import TokenError

from users.authentication import StaffJWTAuthentication

from . import live

NOT_SIGNED_IN = 4401


def staff_of(token: str):
    """The same checks as every API call: a switched-off person gets no live events."""
    auth = StaffJWTAuthentication()
    try:
        return auth.get_user(auth.get_validated_token(token.encode()))
    except (APIException, TokenError):
        return None


class LiveConsumer(AsyncJsonWebsocketConsumer):
    staff_id = None
    heartbeat = None

    async def connect(self):
        query = parse_qs(self.scope.get("query_string", b"").decode(errors="replace"))
        self.token = (query.get("token") or [""])[0]
        staff = await database_sync_to_async(staff_of)(self.token)
        if staff is None:
            await self.close(code=NOT_SIGNED_IN)
            return
        self.staff_id = staff.pk
        for group in (live.group_of(staff.pk), live.EVERYONE):
            await self.channel_layer.group_add(group, self.channel_name)
        await self.accept()
        await database_sync_to_async(live.connect)(staff, self.channel_name)
        await self.tell_presence(online=True)
        self.heartbeat = asyncio.create_task(self.keep_alive())

    async def disconnect(self, code):
        if self.heartbeat:
            self.heartbeat.cancel()
        if self.staff_id is None:
            return
        for group in (live.group_of(self.staff_id), live.EVERYONE):
            await self.channel_layer.group_discard(group, self.channel_name)
        await database_sync_to_async(live.disconnect)(self.staff_id, self.channel_name)
        await self.tell_presence(online=False)

    async def receive(self, text_data=None, bytes_data=None, **kwargs):
        """Nothing is accepted from the app: it sends through the API."""

    async def keep_alive(self):
        """Also notices when the login ends or Baslyk switches the person off."""
        while True:
            await asyncio.sleep(live.HEARTBEAT)
            if await database_sync_to_async(staff_of)(self.token) is None:
                await self.close(code=NOT_SIGNED_IN)
                return
            await database_sync_to_async(live.beat)(self.staff_id, self.channel_name)

    async def tell_presence(self, online: bool):
        count = await database_sync_to_async(live.online_count)()
        event = {
            "type": "presence",
            "onlineCount": count,
            "staffId": str(self.staff_id),
            "online": online or self.staff_id in await database_sync_to_async(live.connected_ids)(),
        }
        await self.channel_layer.group_send(live.EVERYONE, {"type": "live.event", "event": event})

    async def live_event(self, message):
        await self.send_json(message["event"])
