"""Saýlan app step 2: team chat."""

from datetime import timedelta

from django.urls import reverse
from django.utils import timezone

from chat.models import Chat, Message
from users.enums import Roles
from users.models import Role, Staff
from users.tests_app_api import AppBase, make_staff


class AppChatTests(AppBase):
    LIST = "/chat/channels"

    def setUp(self):
        super().setUp()
        self.keeper = make_staff("myrat", Roles.SKLADCY, first_name="Myrat")
        self.cashier = make_staff("ayna", Roles.KASSIR, first_name="Aýna")

    def as_user(self, user):
        self.me = Staff.objects.get(pk=user.pk)
        self.client.force_authenticate(user=self.me)

    def path(self, channel):
        return f"{self.LIST}/{channel}/messages"

    def write(self, user, channel, text="Salam"):
        self.as_user(user)
        return self.call("post", self.path(channel), {"text": text})

    def channel(self, user, channel):
        self.as_user(user)
        return next(c for c in self.call("get", self.LIST).data["channels"] if c["id"] == channel)

    def test_channel_list(self):
        self.as_user(self.seller)
        data = self.call("get", self.LIST).data
        self.assertEqual(set(data), {"channels", "staff", "onlineCount", "totalUnread"})
        groups = [c["id"] for c in data["channels"] if c["kind"] == "group"]
        self.assertEqual(groups, ["ch-general", "ch-sales-warehouse", "ch-cashier"])
        peers = {c["peerUserId"] for c in data["channels"] if c["kind"] == "dm"}
        self.assertEqual(peers, {str(u.pk) for u in (self.boss, self.keeper, self.cashier)})
        self.assertEqual(len(data["staff"]), 4)
        me = next(p for p in data["staff"] if p["id"] == str(self.seller.pk))
        self.assertEqual((me["role"], me["roleLabel"]), ("SATYJY", "Satyjy"))

    def test_group_message_unread_then_read(self):
        res = self.write(self.seller, "ch-general", " Salam hemmä ")
        self.assertEqual(res.status_code, 200)
        message = res.data["message"]
        self.assertEqual((message["text"], message["senderName"]), ("Salam hemmä", "Merdan K."))
        self.assertEqual((message["channelId"], message["read"]), ("ch-general", False))
        self.assertEqual(self.channel(self.seller, "ch-general")["unreadCount"], 0)
        self.assertEqual(self.channel(self.keeper, "ch-general")["unreadCount"], 1)
        self.assertEqual(self.call("get", self.LIST).data["totalUnread"], 1)

        self.assertEqual(len(self.call("get", self.path("ch-general")).data["messages"]), 1)
        self.assertEqual(self.channel(self.keeper, "ch-general")["unreadCount"], 0)
        self.as_user(self.seller)
        self.assertTrue(self.call("get", self.path("ch-general")).data["messages"][0]["read"])
        self.assertEqual(Chat.objects.filter(slug="ch-general").count(), 1)

    def test_direct_messages_are_private(self):
        self.write(self.seller, f"dm-{self.keeper.pk}", "Diňe saňa")
        self.write(self.keeper, f"dm-{self.seller.pk}", "Bolýar")
        self.assertEqual(Chat.objects.filter(is_group=False).count(), 1)
        messages = self.call("get", self.path(f"dm-{self.seller.pk}")).data["messages"]
        self.assertEqual([m["text"] for m in messages], ["Diňe saňa", "Bolýar"])
        self.assertEqual({m["channelId"] for m in messages}, {f"dm-{self.seller.pk}"})

        # Even Baslyk cannot read other people's direct messages
        for outsider in (self.cashier, self.boss):
            for peer in (self.seller, self.keeper):
                self.as_user(outsider)
                data = self.call("get", self.path(f"dm-{peer.pk}")).data
                self.assertEqual(data["messages"], [])
            self.assertEqual(self.call("get", self.LIST).data["totalUnread"], 0)

    def test_department_channels_follow_roles(self):
        self.write(self.seller, "ch-sales-warehouse")
        self.as_user(self.cashier)
        self.assertEqual(self.call("get", self.path("ch-sales-warehouse")).status_code, 404)
        self.assertEqual(self.write(self.cashier, "ch-sales-warehouse").status_code, 404)
        self.assertEqual(self.write(self.keeper, "ch-cashier").status_code, 404)
        self.assertEqual(self.write(self.boss, "ch-cashier").status_code, 200)
        self.keeper.roles.set([Role.objects.get(name=Roles.ISGARLER_BOLUMI)])
        self.as_user(self.keeper)
        self.assertEqual(self.call("get", self.path("ch-sales-warehouse")).status_code, 404)

    def test_unknown_channels(self):
        room = Chat.objects.create(name="Gizlin", is_group=True)
        gone = make_staff("gone", is_active=False)
        self.as_user(self.seller)
        for channel in ("nope", "dm-x", "dm-99999", f"dm-{self.seller.pk}", f"dm-{gone.pk}",
                        f"room-{room.pk}"):
            self.assertEqual(self.call("get", self.path(channel)).status_code, 404, channel)
            self.assertEqual(self.call("post", self.path(channel), {"text": "x"}).status_code, 404)

    def test_rooms_of_the_older_api_appear_and_dms_are_shared(self):
        self.as_user(self.seller)
        make = lambda **d: self.client.post(reverse("chat-room-list"), d, format="json").data["id"]
        group = make(is_group=True, name="Toparym", participant_ids=[self.keeper.pk])
        direct = make(is_group=False, participant_ids=[self.keeper.pk])
        self.assertEqual(self.write(self.keeper, f"room-{group}").status_code, 200)
        self.write(self.keeper, f"dm-{self.seller.pk}")
        self.assertEqual(Message.objects.filter(chat=direct).count(), 1)

    def test_empty_message_and_anonymous(self):
        self.assertEqual(self.write(self.seller, "ch-general", "   ").status_code, 400)
        self.client.force_authenticate(user=None)
        self.assertEqual(self.call("get", self.LIST).status_code, 401)

    def test_new_employee_does_not_inherit_old_unread(self):
        self.write(self.seller, "ch-general")
        Message.objects.update(created_at=timezone.now() - timedelta(days=30))
        newcomer = make_staff("new", Roles.SATYJY)
        self.assertEqual(self.channel(newcomer, "ch-general")["unreadCount"], 0)

    def test_using_the_app_makes_a_person_online(self):
        token = self.login("merdan").data["token"]
        self.use(token)
        self.call("get", "/auth/me")
        data = self.call("get", self.LIST).data
        me = next(p for p in data["staff"] if p["id"] == str(self.seller.pk))
        self.assertEqual((me["online"], me["statusText"], data["onlineCount"]), (True, "Onlaýn", 1))
        Staff.objects.filter(pk=self.seller.pk).update(last_seen=timezone.now() - timedelta(minutes=20))
        self.as_user(self.boss)
        me = next(
            p for p in self.call("get", self.LIST).data["staff"] if p["id"] == str(self.seller.pk)
        )
        self.assertEqual((me["online"], me["statusText"]), (False, "20 min öň görüldi"))

    def test_list_does_not_slow_down_with_more_staff(self):
        self.as_user(self.boss)
        with self.assertNumQueries(7):
            self.call("get", self.LIST)
        for i in range(15):
            make_staff(f"s{i}", Roles.SATYJY)
        self.as_user(self.boss)
        with self.assertNumQueries(7):
            self.call("get", self.LIST)
