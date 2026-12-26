"""Saýlan app step 2: Baslyk home page and directives."""

from datetime import datetime, timedelta
from unittest.mock import patch

from django.urls import reverse
from django.utils import timezone

from hr.enums import Status
from hr.models import Task, TaskProgress
from tiger.client import TigerConnectionError
from users.enums import Roles
from users.models import Role, Staff
from users.tests_app_api import AppBase, make_staff

SALES = "api.v1.app.home.get_daily_sales"
INVOICES = "api.v1.app.home.get_recent_sales_invoices"


def at(hour, minute=0, day=25):
    return timezone.make_aware(datetime(2026, 12, day, hour, minute))


class DirectiveTests(AppBase):
    BOSS, MINE = "/boss/directives", "/seller/directives"

    def setUp(self):
        super().setUp()
        self.jemal = make_staff("jemal", Roles.SATYJY, first_name="Jemal")
        self.cashier = make_staff("ayna", Roles.KASSIR, first_name="Aýna")

    def as_user(self, user):
        self.client.force_authenticate(user=Staff.objects.get(pk=user.pk))

    def send(self, target="all", text="Sklady barlaň", **data):
        self.as_user(self.boss)
        body = {"employee_id": target, "text": text, "priority": "normal", "deadline": "16:00",
                "whatsapp_sync": True, **data}
        return self.call("post", self.BOSS, body)

    def boss_row(self):
        self.as_user(self.boss)
        return self.call("get", self.BOSS).data[0]

    def test_send_to_one_person_and_follow_every_status(self):
        res = self.send(str(self.seller.pk), priority="urgent")
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(
            set(res.data["directive"]),
            {"id", "status", "employee_id", "text", "priority", "deadline", "whatsapp_sync",
             "created_at"},
        )
        pk = res.data["directive"]["id"]
        row = self.boss_row()
        self.assertEqual((row["assignee"], row["assigneeRole"]), ("Merdan K.", "Satyjy"))
        self.assertEqual((row["status"], row["urgent"]), ("Garaşýar", True))
        self.assertEqual(row["author"], "Döwran S. (Başlyk)")
        self.assertFalse(row["sentViaWhatsApp"])  # nothing was really sent

        self.as_user(self.seller)
        mine = self.call("get", self.MINE).data
        self.assertEqual(mine["summary"], {"total": 1, "urgent": 1, "in_progress": 0, "completed": 0})
        self.assertEqual(mine["items"][0]["status"], "Garaşylýar")
        self.assertEqual(self.boss_row()["status"], "Gördüm")

        self.as_user(self.seller)
        res = self.call("patch", f"{self.MINE}/{pk}/status", {"status": "Ýerine ýetirilýär"})
        self.assertEqual(res.data["directive"]["status"], "Ýerine ýetirilýär")
        self.assertEqual(self.boss_row()["status"], "Ýerine ýetirilýär")

        self.as_user(self.seller)
        report = {"note": "Taýýar", "photo_name": "a.jpg",
                  "sub_steps": [{"id": "do", "label": "x", "completed": True}]}
        res = self.call("post", f"{self.MINE}/{pk}/report", report)
        self.assertEqual(res.status_code, 201)
        item = res.data["directive"]
        self.assertEqual((item["status"], item["reportNote"]), ("Tamamlandy", "Taýýar"))
        self.assertTrue(item["subSteps"][0]["completed"])
        row = self.boss_row()
        self.assertEqual((row["status"], row["recipients"][0]["reportNote"]), ("Tamamlandy", "Taýýar"))

        self.as_user(self.seller)
        res = self.call("patch", f"{self.MINE}/{pk}/status", {"status": "Ýerine ýetirilýär"})
        self.assertEqual(res.status_code, 400)

    def test_department_directive_waits_for_everyone(self):
        pk = self.send("dept-satyjy").data["directive"]["id"]
        self.assertCountEqual(
            TaskProgress.objects.values_list("staff", flat=True), [self.seller.pk, self.jemal.pk]
        )
        self.as_user(self.seller)
        self.call("patch", f"{self.MINE}/{pk}/status", {"status": "Tamamlandy"})
        row = self.boss_row()
        self.assertEqual((row["assignee"], row["assigneeRole"]), ("Satyjylar", "Satyjy • 1/2"))
        self.assertEqual(row["status"], "Ýerine ýetirilýär")

        # The older task API must not close it for the others either
        self.as_user(self.jemal)
        self.assertEqual(self.call("get", self.MINE).data["items"][0]["status"], "Garaşylýar")
        self.client.post(reverse("task-finish", kwargs={"pk": pk}))
        self.assertEqual(self.boss_row()["status"], "Tamamlandy")
        self.assertEqual(Task.objects.get(pk=pk).status, Status.COMPLETED)

    def test_older_finish_by_one_recipient_keeps_it_open(self):
        pk = self.send("dept-satyjy").data["directive"]["id"]
        self.as_user(self.seller)
        self.client.post(reverse("task-finish", kwargs={"pk": pk}))
        self.assertNotEqual(Task.objects.get(pk=pk).status, Status.COMPLETED)

    def test_everyone_skips_baslyk_blocked_and_switched_off_staff(self):
        make_staff("gone", Roles.SATYJY, is_active=False)
        make_staff("boss2", Roles.BASLYK)
        make_staff("off", Roles.SURUJI)
        Role.objects.filter(name=Roles.SURUJI).update(is_enabled=False)
        self.send("all")
        names = [p.staff.username for p in TaskProgress.objects.all()]
        self.assertCountEqual(names, ["merdan", "jemal", "ayna"])

    def test_bad_input(self):
        for target in ("emp-1", "999999", "dept-nope", "dept-hr", str(self.boss.pk)):
            self.assertEqual(self.send(target).status_code, 400, target)
        for data in ({"deadline": "25:00"}, {"deadline": "ertir"}, {"text": " "}, {"priority": "x"}):
            self.assertEqual(self.send(**data).status_code, 400, data)
        self.assertFalse(Task.objects.exists())

    def test_deadline_is_the_next_time_the_clock_shows_it_then_overdue(self):
        with patch("django.utils.timezone.now", return_value=at(10)):
            self.send("dept-satyjy")
            self.assertEqual(Task.objects.first().deadline, at(16))
            self.assertEqual(self.boss_row()["deadline"], "16:00")
        with patch("django.utils.timezone.now", return_value=at(16, 1)):
            self.assertEqual(self.boss_row()["status"], "Gijikdi")
            self.as_user(self.seller)
            self.assertEqual(self.call("get", self.MINE).data["items"][0]["deadlineNote"], "Gijikdi")
        with patch("django.utils.timezone.now", return_value=at(17)):
            self.send("dept-kassir")
            self.assertEqual(Task.objects.get(audience="Kassir").deadline, at(16, day=26))

    def test_access(self):
        pk = self.send(str(self.seller.pk)).data["directive"]["id"]
        for user in (self.seller, self.cashier):
            self.as_user(user)
            self.assertEqual(self.call("get", self.BOSS).status_code, 403)
            self.assertEqual(self.call("post", self.BOSS, {"text": "x"}).status_code, 403)
        # Someone who did not receive it neither sees nor answers it
        self.assertEqual(self.call("get", self.MINE).data["items"], [])
        for method, path, body in (
            ("patch", "status", {"status": "Tamamlandy"}), ("post", "report", {"note": "x"}),
        ):
            self.assertEqual(self.call(method, f"{self.MINE}/{pk}/{path}", body).status_code, 404)
        self.client.force_authenticate(user=None)
        self.assertEqual(self.call("get", self.MINE).status_code, 401)

    def test_ordinary_tasks_stay_out_of_directives(self):
        task = Task.objects.create(title="Private", created_by=self.seller)
        task.assigned_to.add(self.seller)
        self.as_user(self.boss)
        self.assertEqual(self.call("get", self.BOSS).data, [])


class BossHomeTests(AppBase):
    def setUp(self):
        super().setUp()
        self.client.force_authenticate(user=self.boss)

    def test_weekly_sales(self):
        rows = [{"date": "2026-12-25", "net_revenue": 48500.4, "total_cost": 30000, "costed_revenue": 48500.4},
                {"date": "2026-12-23", "net_revenue": 900, "total_cost": 500, "costed_revenue": 900}]
        with patch("django.utils.timezone.now", return_value=at(12)), patch(
            SALES, return_value=rows
        ) as tiger:
            week = self.call("get", "/sales/weekly").data
        tiger.assert_called_once_with("2026-12-19", "2026-12-25")
        self.assertEqual([d["day"] for d in week], ["Şen", "Ýek", "Duş", "Siş", "Çar", "Pen", "Anna"])
        self.assertEqual((week[-1]["amount"], week[-1]["label"]), (48500, "48.5K TMT"))
        self.assertEqual([d["highlight"] for d in week], [False] * 6 + [True])
        self.assertEqual((week[4]["label"], week[5]["amount"]), ("900 TMT", 0))

    def test_dashboard(self):
        Staff.objects.filter(pk=self.seller.pk).update(last_seen=timezone.now())
        Task.objects.create(title="a", is_directive=True)
        Task.objects.create(title="b", is_directive=True, status=Status.COMPLETED)
        today = timezone.localdate().isoformat()
        invoice = {"invoice_ref": 7, "fiche_no": "F7", "client_name": "Gurban", "client_phone": "",
                   "net_total": 8500.0, "date": today}
        with patch(
            SALES, return_value=[{"date": today, "net_revenue": 1000, "total_cost": 600, "costed_revenue": 1000}]
        ), patch(INVOICES, return_value=[invoice]), patch(
            "api.v1.app.home.month_net", return_value=(None, 0)
        ), patch("api.v1.app.home.get_sales_by_category", return_value=[]):
            data = self.call("get", "/boss/dashboard").data
        self.assertEqual(
            data["kpi"],
            {"sales_today": 1000, "staff_online": {"online": 1, "total": 2}, "net_profit": 400,
             "pending_directives": 1, "customers": {"total": 0, "bought": 0, "asked": 0},
             "tasks": {"done": 1, "total": 2}, "open_positions": 0},
        )
        self.assertEqual((data["recent_sales"][0]["code"], data["live_staff"]), ("F7", []))

    def test_tiger_down_is_an_error_not_zero(self):
        with patch(SALES, side_effect=TigerConnectionError("x")):
            for path in ("/boss/dashboard", "/sales/weekly"):
                res = self.call("get", path)
                self.assertEqual((res.status_code, res.data["code"]), (503, "tiger_unavailable"))

    def test_company_numbers_are_baslyk_only(self):
        director = make_staff("kd", Roles.KOMMERSIAL_DIREKTOR)
        for user in (self.seller, director):
            self.client.force_authenticate(user=user)
            for path in ("/boss/dashboard", "/sales/weekly"):
                self.assertEqual(self.call("get", path).status_code, 403)
