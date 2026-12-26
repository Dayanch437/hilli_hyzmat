"""Saýlan app: Baslyk's bonuses, reports, settings and profile. Tiger gives fixed answers."""

import os
import tempfile
from pathlib import Path
from unittest.mock import patch

from django.test import override_settings
from django.utils import timezone

from chat.models import Notification
from crm.models import BonusApproval, BonusRule, Order, SalesTarget, ZReport
from crm.tests_app_accountant import sales
from crm.tests_app_commercial import CommercialBase, seller_row
from hr.models import EmployeeFile, Task, Vacancy
from tiger.client import TigerConnectionError
from users.enums import Roles
from users.models import Staff
from users.tests_app_api import make_staff

REPORTS = "api.v1.app.boss_reports."
TIERS = [{"minPlanPercent": 90, "ratePercent": 1.5}, {"minPlanPercent": 100, "ratePercent": 2}]


class BossBase(CommercialBase):
    def setUp(self):
        super().setUp()
        self.today = timezone.localdate()
        self.period = f"{self.today:%Y-%m}"
        self.sold = [seller_row(5, "MERDAN", 9000.0, 3), seller_row(7, "TAYMAZ", 11000.0, 1)]
        for row in self.groups:
            row["pieces"] = 3.0
        self.day = {"date": self.today.isoformat(), "net_revenue": 1000.0, "total_cost": 600.0,
                    "costed_revenue": 1000.0, "invoice_count": 2}
        documents = lambda *a, **k: [
            {"ref": 9, "code": "SF9", "date": self.today.isoformat(), "amount": 8500.0,
             "customer": "G", "phone": "", "seller": "TAYMAZ", "line_count": 2, "product": "D"},
            {"ref": 8, "code": "SF8", "date": self.today.isoformat(), "amount": 100.0,
             "customer": "G", "phone": "", "seller": "TAYMAZ", "line_count": 1, "product": "E"}]
        answers = {
            "api.v1.app.sellers.get_sales_by_seller": lambda *a: self.sold,
            REPORTS + "get_daily_sales": lambda *a: [self.day],
            REPORTS + "get_sales_by_category": lambda *a: self.groups,
            REPORTS + "get_expenses": lambda *a, **k: [{"amount": 3000.0}],
            REPORTS + "get_sales_documents": documents,
            "api.v1.app.home.get_daily_sales": lambda *a: [self.day],
            "api.v1.app.home.get_sales_by_category": lambda *a: self.groups,
            "api.v1.app.home.get_recent_sales_invoices": lambda **k: [],
            "api.v1.app.boss_pages.tiger_latency_ms": lambda: 3,
        }
        for name, answer in answers.items():
            patcher = patch(name, side_effect=answer)
            patcher.start()
            self.addCleanup(patcher.stop)

    def boss_get(self, path, user=None, code=200):
        res = self.do(user or self.boss, "get", path)
        self.assertEqual(res.status_code, code, res.data)
        return res.data

    def boss_send(self, method, path, data=None, user=None, code=200):
        res = self.do(user or self.boss, method, path, data or {})
        self.assertEqual(res.status_code, code, res.data)
        return res.data

    def rule(self, tiers=TIERS, code=200):
        return self.boss_send("put", "/boss/bonus-rule", {"tiers": tiers}, code=code)

    def plan(self, key, amount, month=None):
        SalesTarget.objects.update_or_create(
            month=month or self.today.replace(day=1), seller_key=key,
            defaults={"amount": amount, "set_by": self.boss})

    def row(self, key):
        return next(r for r in self.boss_get("/boss/bonuses")["rows"] if r["id"] == key)

    def approve(self, key, code=200):
        return self.boss_send("post", f"/boss/bonuses/{key}/approve", {"period": self.period}, code=code)

    def award(self, key, amount=200, code=201, **data):
        return self.boss_send("post", "/boss/bonuses", {
            "period": self.period, "rowId": key, "amountTmt": amount, "reason": "Sag bol", **data}, code=code)


class BonusTests(BossBase):
    def test_only_baslyk(self):
        for user in (self.seller, self.director):
            self.boss_get("/boss/bonuses", user, 403)
            self.boss_send("put", "/boss/bonus-rule", {"tiers": TIERS}, user, 403)
            self.boss_send("post", "/boss/bonuses/t5/approve", {"period": self.period}, user, 403)

    def test_no_rule_no_bonus(self):
        self.plan("t5", 1000)
        page = self.boss_get("/boss/bonuses")
        self.assertEqual((page["salesTiers"], page["period"]), ([], self.period))
        self.assertEqual([r["bonusTmt"] for r in page["rows"] if "salesTmt" in r], [0] * 3)

    def test_highest_reached_tier_counts_for_all_sales(self):
        self.rule()
        self.assertEqual(self.boss_get("/boss/bonuses")["salesTiers"][0]["minPlanPercent"], 100)
        for plan, bonus in ((9000, 180), (9001, 135), (10000, 135), (10001, 0), (0, 0), (4500, 180)):
            self.plan("t5", plan)
            self.assertEqual(self.row("t5")["bonusTmt"], bonus, plan)
        self.plan("t5", 9004)  # shown as 100.0% if rounded, but the plan is not reached
        self.assertLess(self.row("t5")["planPercent"], 100)

    def test_wrong_rules(self):
        for wrong in ([{"minPlanPercent": -1, "ratePercent": 1}], [{"minPlanPercent": 1, "ratePercent": 0}],
                      [{"minPlanPercent": 1, "ratePercent": 100.1}], [{"minPlanPercent": "nan", "ratePercent": 1}],
                      [{"minPlanPercent": 1, "ratePercent": "nan"}], [TIERS[0], TIERS[0]], "x"):
            self.rule(wrong, 400)
        self.boss_send("put", "/boss/bonus-rule", {}, code=400)
        self.assertFalse(BonusRule.objects.exists())
        self.rule([{"minPlanPercent": 0, "ratePercent": 100}])
        self.rule([])

    def test_approval_freezes_the_amount(self):
        self.rule()
        self.plan("t5", 9000)
        self.approve("t5")
        self.assertEqual(self.approve("t5", 409)["code"], "already_decided")
        self.sold[0]["net_revenue"] = 50000.0
        self.rule([{"minPlanPercent": 0, "ratePercent": 10}])
        row = self.row("t5")
        self.assertEqual((row["bonusTmt"], row["salesTmt"], row["status"]), (180, 9000, "Tassyklanan"))
        self.assertEqual(self.row("t7")["bonusTmt"], 1100)
        self.award("t5", 20)
        row = self.row("t5")
        self.assertEqual((row["bonusTmt"], row["extraTmt"], row["status"]), (200, 20, "Tassyklanan"))

    def test_past_months_keep_their_rule(self):
        self.rule([{"minPlanPercent": 0, "ratePercent": 10}])
        past = (self.today.replace(day=1) - timezone.timedelta(days=1)).replace(day=1)
        page = self.boss_get(f"/boss/bonuses?period={past:%Y-%m}")
        self.assertEqual((page["period"], page["salesTiers"]), (f"{past:%Y-%m}", []))
        self.assertEqual({r["bonusTmt"] for r in page["rows"]}, {0})

    def test_awards(self):
        key = f"s{self.cashier.pk}"
        self.award(key, "150.50")
        row = self.row(key)
        self.assertEqual((row["bonusTmt"], row["role"], row["status"], "salesTmt" in row), (150.5, "Kassir", "Garaşylýan", False))
        for wrong in ({"amountTmt": 0}, {"amountTmt": -5}, {"reason": ""}, {"period": "2020-01"}, {"period": "x"}):
            self.award(key, code=400, **wrong)
        self.award("s99999", code=404)
        self.award(f"s{self.boss.pk}", code=404)
        self.assertIn("150 TMT", Notification.objects.get(staff=self.cashier).title.replace("151", "150"))
        mine = self.boss_get("/cashier/bonuses", self.cashier)
        self.assertEqual((mine["summary"]["monthly_total_tmt"], mine["items"][0]["reason"]), (150.5, "Sag bol"))
        self.award(f"s{self.driver.pk}", 70)
        self.assertEqual(self.boss_get("/delivery/bonuses", self.driver)["kpi"]["monthTotalTmt"], 70)
        Staff.objects.filter(pk=self.cashier.pk).update(is_active=False)
        self.assertEqual(self.row(key)["bonusTmt"], 150.5)  # what was given does not disappear

    def test_everyone_sees_the_same_amount(self):
        self.rule()
        self.plan("t5", 9000)
        self.award("t5", 20)
        page = self.boss_get("/seller/bonuses", self.seller)
        self.assertEqual((page["summary"]["monthly_bonus_tmt"], page["summary"]["pending_bonus_tmt"]), (200, 180))
        self.assertEqual((page["items"][0]["bonusRateLabel"], page["rates"][0]["rate"], len(page["items"])), ("2%", "2%", 2))
        self.assertEqual(self.boss_get("/seller/dashboard", self.seller)["bonus_earned"], 200)
        self.assertEqual(self.boss_get("/seller/profile", self.seller)["kpi"]["monthlyBonusTmt"], 200)
        director = self.get("sellers")
        self.assertEqual((director["sellers"][1]["bonusTmt"], director["kpi"]["totalBonusTmt"]), (200, 200))
        self.assertEqual(self.get("reports")["sellerBreakdown"][1]["bonusTmt"], 200)

        Staff.objects.filter(pk=self.seller.pk).update(tiger_account_code="335.1")
        payroll = [{"account_code": "335.1", "name": "M", "accrued": 500.0, "paid": 0.0}]
        with patch("api.v1.app.accountant.get_payroll", return_value=payroll):
            page = self.boss_get("/accountant/payroll")
        self.assertEqual((page["employees"][0]["bonusTmt"], page["employees"][0]["netPayTmt"], page["kpi"]["total_bonus_tmt"]), (200, 500, 200))

        hr = make_staff("hr", Roles.ISGARLER_BOLUMI)
        EmployeeFile.objects.get_or_create(staff=self.seller)
        for user, amount in ((hr, 0), (self.boss, 200)):  # HR has no salary switch
            with patch("api.v1.app.hr.get_payroll", return_value=[]):
                rows = self.boss_get("/hr/payroll-kpi", user)["items"]
            self.assertEqual(next(r for r in rows if r["id"] == str(self.seller.pk))["bonusTmt"], amount)

    def test_seller_home_opens_without_tiger(self):
        self.rule()
        with patch("api.v1.app.sellers.get_sales_by_seller", side_effect=TigerConnectionError("x")):
            page = self.boss_get("/seller/dashboard", self.seller)
            self.boss_get("/seller/bonuses", self.seller, 503)
        self.assertEqual((page["bonus_earned"], page["bonus_missing"]), (0, True))

    def test_person_linked_to_tiger_later_keeps_the_award(self):
        self.award(f"s{self.jemal.pk}", 50)
        Staff.objects.filter(pk=self.jemal.pk).update(tiger_salesman_ref=7)
        self.assertEqual(self.row("t7")["bonusTmt"], 50)
        self.approve("t7")
        self.assertEqual(BonusApproval.objects.get().amount, 0)


class ReportTests(BossBase):
    def test_sales_archive(self):
        paid = self.paid(payment_method="installment")
        entered = self.paid(payment_method="cash")
        Order.objects.filter(pk=entered.pk).update(tiger_entered_at=timezone.now(), tiger_fiche_no="SF9")
        page = self.boss_get("/boss/sales-archive")
        kpi = page["kpi"]
        self.assertEqual((kpi["monthSalesTmt"], kpi["monthDeltaPercent"], kpi["itemsSold"]), (20000, 0, 6))
        self.assertEqual((kpi["todaySalesTmt"], kpi["todayOrders"], kpi["netProfitTmt"]), (1000, 2, 5000))
        self.assertEqual([(r["code"], r["paymentGroup"]) for r in page["rows"]], [(paid.code, "credit"), ("SF9", "cash"), ("SF8", "")])
        self.assertEqual(page["tabCounts"], {"all": 3, "cash": 1, "card": 0, "credit": 1})
        self.assertEqual((page["tiger"]["inSync"], page["tiger"]["receiptsCount"]), (False, 4))
        self.assertEqual(page["categories"][0], {"label": "DIWANLAR", "pct": 75, "amountTmt": 15000})

    def test_monthly_report(self):
        self.do(self.seller, "post", "/seller/customers", {"type": "visit", "phone": ""})
        page = self.boss_get("/boss/monthly-report")
        self.assertEqual(page["kpi"], {"salesTmt": 20000, "salesDeltaPercent": 0, "netProfitTmt": 5000, "marginPercent": 25,
                                       "customers": 3, "buyers": 2, "expensesTmt": 3000})
        self.assertEqual(len(page["weeks"]), min((self.today.day - 1) // 7 + 1, 4))
        self.assertEqual((page["weeks"][-1]["salesTmt"], page["weeks"][-1]["customers"]), (1000, 3))
        self.assertEqual(page["categories"][0]["actual"], "15 000 TMT")

    def test_missing_costs_are_said(self):
        with patch("api.v1.app.commercial.get_sales_dashboard", side_effect=lambda *a: sales(20000.0, 0.0, 4) | {
                "summary": {"net_revenue": 20000.0, "total_cost": 0.0, "costed_revenue": 0.0, "invoice_count": 4}}):
            for page in ("sales-archive", "monthly-report"):
                data = self.boss_get(f"/boss/{page}")
                self.assertEqual((data["costMissing"], data["kpi"]["netProfitTmt"]), (True, 0))
            self.assertNotIn("month_net_profit", self.boss_get("/boss/dashboard")["kpi"])

    def test_dashboard_extra_figures(self):
        Vacancy.objects.create(title="Satyjy", created_by=self.boss)
        Task.objects.create(title="a", is_directive=True)
        page = self.boss_get("/boss/dashboard")
        kpi = page["kpi"]
        self.assertEqual((kpi["month_net_profit"], kpi["month_margin_percent"], kpi["open_positions"]), (5000, 25, 1))
        self.assertEqual((kpi["customers"], kpi["tasks"]), ({"total": 2, "bought": 2, "asked": 0}, {"done": 0, "total": 1}))
        self.assertNotIn("sales_delta_percent", kpi)
        self.assertEqual(page["category_share"], [{"label": "DIWANLAR", "pct": 75}, {"label": "Topary ýok", "pct": 25}])


class BossPageTests(BossBase):
    def test_only_baslyk_and_tiger_down(self):
        paths = ("sales-archive", "monthly-report", "settings", "profile")
        for path in paths:
            self.boss_get(f"/boss/{path}")
            self.boss_get(f"/boss/{path}", self.director, 403)
        for path in ("tiger-sync", "backup", "integrations/logo-tiger/test"):
            self.boss_send("post", f"/boss/{path}", user=self.director, code=403)
        down = TigerConnectionError("x")
        with patch("api.v1.app.boss_pages.tiger_latency_ms", side_effect=down):
            self.assertEqual(self.boss_send("post", "/boss/tiger-sync", code=503)["code"], "tiger_unavailable")
            self.assertEqual(self.boss_get("/boss/settings")["integrations"][0]["variant"], "danger")

    def test_settings(self):
        form = self.boss_get("/boss/settings")["settings"]
        page = self.boss_send("patch", "/boss/settings", {**form, "storeName": "Hilli", "qrAttendance": True, "autoBackup": True})
        self.assertEqual((page["settings"]["storeName"], page["settings"]["qrAttendance"], page["settings"]["autoBackup"]), ("Hilli", False, False))
        self.boss_send("patch", "/boss/settings", {"workHours": "9-18"})
        self.assertEqual(self.boss_get("/boss/settings")["settings"]["storeName"], "Hilli")

    def test_integrations_and_sync(self):
        self.paid()
        self.assertIn("1 satuw girizilmeli", self.boss_send("post", "/boss/tiger-sync")["message"])
        self.boss_send("post", "/boss/integrations/logo-tiger/test")
        self.assertEqual(self.boss_send("post", "/boss/integrations/whatsapp-telegram/test", code=409)["code"], "not_available")
        self.boss_send("post", "/boss/integrations/x/test", code=404)

    def test_backup(self):
        self.assertEqual(self.boss_send("post", "/boss/backup", code=409)["code"], "not_available")
        with tempfile.TemporaryDirectory() as folder:
            dump = Path(folder, "a.dump")
            with override_settings(BACKUP_FOLDER=folder, BACKUP_COMMAND="false"):
                self.boss_send("post", "/boss/backup", code=503)
                self.assertFalse(self.boss_get("/boss/settings")["settings"]["autoBackup"])
            with override_settings(BACKUP_FOLDER=folder, BACKUP_COMMAND=f"touch {dump}"):
                self.assertIn("taýýar", self.boss_send("post", "/boss/backup")["message"])
                self.assertIn("eýýäm", self.boss_send("post", "/boss/backup")["message"])
                self.assertTrue(self.boss_get("/boss/settings")["settings"]["autoBackup"])
                os.utime(dump, (0, 0))
                self.assertFalse(self.boss_get("/boss/settings")["settings"]["autoBackup"])

    def test_profile(self):
        page = self.boss_get("/boss/profile")
        self.assertEqual((page["profile"]["fullName"], page["profile"]["notifCashier"]), ("Döwran S.", True))
        self.award("t5")
        form = {**page["profile"], "fullName": "Döwran Saparow", "phone": "+993 61 23-45-67", "language": "Русский (RU)",
                "notifOrders": True, "notifCashier": False, "twoFactorEnabled": True}
        got = self.boss_send("patch", "/boss/profile", form)
        self.assertEqual((got["profile"]["fullName"], got["profile"]["language"], got["profile"]["twoFactorEnabled"]), ("Döwran Saparow", "Русский (RU)", False))
        self.assertEqual((got["stats"]["approvedBonusesTmt"], len(got["activity"])), (200, 1))
        self.boss_send("patch", "/boss/profile", {"phone": self.driver.phone_number}, code=400)

        # The two switches really decide what Baslyk is told
        self.paid()
        self.do(self.cashier, "post", "/cashier/z-report/close")
        self.assertEqual([n.title[:10] for n in Notification.objects.filter(staff=self.boss)], ["Täze satuw"])

    def test_counted_cash(self):
        self.paid()
        close = lambda **data: self.do(self.cashier, "post", "/cashier/z-report/close", data)
        self.assertIn("difference_reason", close(actual_cash_tmt=8400).data)
        self.assertEqual(close(actual_cash_tmt=-1).status_code, 400)
        self.assertFalse(ZReport.objects.exists())
        got = close(actual_cash_tmt=8400, difference_tmt=0, difference_reason="Gaýtargy")
        self.assertEqual((got.status_code, got.data["difference_tmt"]), (201, -100))
        self.assertIn("-100", Notification.objects.filter(staff=self.boss).latest("pk").title)
        row = self.do(self.cashier, "get", "/cashier/z-report").data["archive"][0]
        self.assertEqual((row["countedCashTmt"], row["differenceTmt"], row["differenceReason"]), (8400, -100, "Gaýtargy"))

    def test_baslyk_closes_a_task(self):
        self.boss_send("post", "/boss/directives", {"employee_id": str(self.seller.pk), "text": "Arassala"}, code=201)
        path = f"/boss/directives/{Task.objects.get().pk}/status"
        self.boss_send("patch", path, {"status": "Garaşýar"}, code=400)
        self.boss_send("patch", path, {"status": "Tamamlandy"}, self.seller, 403)
        for _ in range(2):
            self.boss_send("patch", path, {"status": "Tamamlandy"})
        self.assertEqual(Task.objects.get().status, "completed")
        self.boss_send("patch", "/boss/directives/999/status", {"status": "Tamamlandy"}, code=404)
