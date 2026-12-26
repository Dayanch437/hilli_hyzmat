"""The bell: who hears about what, and that nobody sees anyone else's."""

from chat.models import Notification
from crm.tests_app_orders import OrderBase
from users.enums import Roles
from users.models import Role
from users.tests_app_api import make_staff


class NotificationTests(OrderBase):
    def bell(self, user):
        res = self.do(user, "get", "/notifications")
        self.assertEqual(res.status_code, 200, res.data)
        return res.data

    def titles(self, user):
        return [n["title"] for n in self.bell(user)["items"]]

    def test_a_sale_rings_at_every_step(self):
        order = self.order(address="30 mkr, jaý 12")
        self.assertEqual(self.titles(self.cashier), [f"Täze satuw {order.code}"])
        self.assertEqual(self.titles(self.cashier2), [f"Täze satuw {order.code}"])
        for quiet in (self.seller, self.jemal, self.keeper, self.driver, self.boss):
            self.assertEqual(self.titles(quiet), [])
        self.do(self.cashier, "post", f"/cashier/payments/{order.pk}/accept")
        self.do(self.cashier, "post", f"/cashier/payments/{order.pk}/accept")  # refused: no second bell
        self.assertEqual(self.titles(self.keeper), [f"Tölenen sargyt {order.code}"])
        self.do(self.keeper, "post", f"/warehouse/loading/{order.pk}/dispatch")
        row = self.bell(self.driver)["items"][0]
        self.assertEqual((row["target"], row["kind"], row["unread"]), (str(order.pk), "order", True))
        self.assertIn("30 mkr, jaý 12", row["body"])

    def test_direct_messages_are_one_line_until_read(self):
        path = f"/chat/channels/dm-{self.seller.pk}/messages"
        self.do(self.boss, "post", path, {"text": "Salam"})
        self.do(self.boss, "post", path, {"text": "Nirede?"})
        data = self.bell(self.seller)
        self.assertEqual((data["unreadCount"], len(data["items"])), (1, 1))
        self.assertEqual((data["items"][0]["title"], data["items"][0]["body"], data["items"][0]["target"]), ("Döwran S.", "Nirede?", f"dm-{self.boss.pk}"))
        self.assertEqual(self.titles(self.boss), [])
        self.assertEqual(self.do(self.seller, "get", f"/chat/channels/dm-{self.boss.pk}/messages").status_code, 200)
        self.assertEqual(self.bell(self.seller)["unreadCount"], 0)
        self.do(self.boss, "post", path, {"text": "Ýene"})
        self.assertEqual((self.bell(self.seller)["unreadCount"], Notification.objects.count()), (1, 2))
        self.do(self.boss, "post", "/chat/channels/ch-general/messages", {"text": "Hemmä"})
        self.assertEqual(self.titles(self.jemal), [])  # groups do not ring

    def test_tasks(self):
        self.do(self.boss, "post", "/boss/directives", {"employee_id": "dept-satyjy", "text": "Barla"})
        for person in (self.seller, self.jemal):
            self.assertEqual(self.bell(person)["items"][0]["body"], "Barla")
        self.do(self.seller, "get", "/seller/directives")
        self.assertEqual((self.bell(self.seller)["unreadCount"], self.bell(self.jemal)["unreadCount"]), (0, 1))

    def test_discounts_ring_for_the_person_who_may_decide(self):
        ask = lambda percent: self.do(self.seller, "post", "/seller/discount-requests", {"item_id": "S1", "percent": percent})
        ask(5)
        self.assertEqual(len(self.titles(self.boss)), 1)  # no director yet
        director = make_staff("aman", Roles.KOMMERSIAL_DIREKTOR)
        ask(5), ask(20)
        self.assertEqual((len(self.titles(director)), len(self.titles(self.boss))), (1, 2))

    def test_reading(self):
        self.order(), self.order()
        first = self.bell(self.cashier)["items"][0]["id"]
        self.assertEqual(self.do(self.cashier2, "post", f"/notifications/{first}/read").status_code, 404)
        self.assertEqual(self.do(self.cashier, "post", f"/notifications/{first}/read").data["unreadCount"], 1)
        self.assertEqual(self.do(self.cashier, "post", "/notifications/read-all").data["read"], 1)
        self.assertEqual((self.bell(self.cashier)["unreadCount"], self.bell(self.cashier2)["unreadCount"]), (0, 2))
        self.client.force_authenticate(None)
        self.assertEqual(self.call("get", "/notifications").status_code, 401)

    def test_switched_off_and_inactive_people_are_skipped(self):
        self.cashier2.is_active = False
        self.cashier2.save()
        self.order()
        self.assertEqual(Notification.objects.count(), 1)
        Role.objects.filter(name=Roles.KASSIR).update(is_enabled=False)
        self.order()
        self.assertEqual(Notification.objects.count(), 1)

    def test_staff_list_says_who_wrote(self):
        path = f"/chat/channels/dm-{self.seller.pk}/messages"
        self.do(self.driver, "post", path, {"text": "a"}), self.do(self.driver, "post", path, {"text": "b"})
        staff = self.do(self.seller, "get", "/chat/channels").data["staff"]
        self.assertEqual((staff[0]["name"], staff[0]["unreadCount"]), ("Serdar", 2))
        self.assertTrue(staff[0]["statusText"].startswith("2 täze habar • "))
        self.assertEqual({p["unreadCount"] for p in staff[1:]}, {0})
        self.do(self.seller, "get", f"/chat/channels/dm-{self.driver.pk}/messages")
        self.assertNotIn("täze habar", str(self.do(self.seller, "get", "/chat/channels").data["staff"]))
