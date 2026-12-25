"""Saýlan app step 4: accountant. Tiger is replaced by small fixed answers."""

import json
from unittest.mock import patch

from django.utils import timezone

from chat.models import Message
from crm.models import FinanceEntry, PayrollApproval, TaxFiling
from crm.tests_app_orders import OrderBase
from tiger.client import TigerConnectionError
from users.enums import Roles
from users.models import Role, Staff
from users.tests_app_api import make_staff

MODULE = "api.v1.app.accountant."


def sales(revenue, cost, count, costed=None):
    return {
        "summary": {"net_revenue": revenue, "total_cost": cost, "costed_revenue": revenue if costed is None else costed, "gross_profit": revenue - cost,
                    "return_amount": 0, "invoice_count": count},
        "by_branch": [{"branch_nr": 0, "branch_name": "Merkez", "net_revenue": revenue}],
        "by_salesperson": [{"code": "S", "name": "Merdan", "net_revenue": revenue, "invoice_count": count}],
        "daily": [],
    }


def account(kind, code, tmt, usd=0, currency="TMT", bank=""):
    return {"kind": kind, "code": code, "name": f"Hasap {code}", "bank": bank, "currency": currency,
            "balance_tmt": tmt, "balance_usd": usd, "last_date": "2026-12-21"}


ACCOUNTS = [account("cash", "K1", 1000.0), account("cash", "K2", 999.0, 50.0, "USD"),
            account("bank", "B1", 3000.0, bank="DYB"), account("bank", "B2", 0.0, bank="SADERAT")]


def expense(ref, code, name, amount, day):
    return {"ref": ref, "code": f"F{ref}", "date": day, "category_code": code, "category": name,
            "description": "", "note": "", "supplier": "X", "amount": amount, "cashbox": "Hasap K1"}


def movement(ref, sign, amount, staff=0, kind="cash"):
    return {"kind": kind, "ref": ref, "code": f"M{ref}", "date": "2026-12-20", "sign": sign,
            "amount": amount, "description": "", "counterparty": f"P{ref}", "account_code": "K1",
            "account_name": "Hasap K1", "bank": "", "is_staff": staff}


class AccountantBase(OrderBase):
    def setUp(self):
        super().setUp()
        self.accountant = make_staff("maral", Roles.BASH_BUGALTER, first_name="Maral")
        today = timezone.localdate().isoformat()
        month = timezone.localdate().replace(day=1).isoformat()
        self.answers = {
            "get_sales_dashboard": lambda a, b: sales(20000.0, 12000.0, 4) if a == month else sales(10000.0, 6000.0, 2),
            "get_expenses": lambda *a, **k: [
                expense(1, "770.002", "BINA KIRA", 500.0, today), expense(2, "770.003", "MAAS", 700.0, today),
                expense(3, "770.012", "NALOG", 230.0, today)],
            "get_money_accounts": lambda: ACCOUNTS,
            "get_money_movements": lambda *a, **k: [movement(1, 0, 900.0), movement(2, 1, 100.0), movement(3, 1, 555.0, staff=1)],
            "get_collections": lambda *a: {"cash": 900.0, "bank": 300.0},
            "get_sales_documents": lambda *a, **k: [{"ref": 9, "code": "SF9", "date": today, "amount": 8500.0, "customer": "G", "phone": "65112233", "seller": "Merdan", "line_count": 2, "product": "DIWAN"}],
            "get_payroll": lambda *a: [{"account_code": "335.1", "name": "Merdan K", "accrued": 4000.0, "paid": 1500.0}, {"account_code": "335.2", "name": "Beýleki", "accrued": 0.0, "paid": 300.0}],
            "get_invoice_totals": lambda codes: {"SF9": 8500.0, "SF8": 8000.0},
        }
        for name, answer in self.answers.items():
            patcher = patch(MODULE + name, side_effect=answer)
            patcher.start()
            self.addCleanup(patcher.stop)

    def allow_payroll(self):
        role = Role.objects.get(name=Roles.BASH_BUGALTER)
        role.access = {**role.access, "accountingPayroll": True}
        role.save()

    def get(self, path, user=None):
        res = self.do(user or self.accountant, "get", f"/accountant/{path}")
        self.assertEqual(res.status_code, 200, res.data)
        return res.data

    def post(self, path, data=None, user=None):
        return self.do(user or self.accountant, "post", f"/accountant/{path}", data)


class SecrecyTests(AccountantBase):
    """The default accountant sees cash and costs, never profit or anyone's pay."""

    def test_payroll_and_profit_are_hidden_until_baslyk_allows(self):
        home = self.get("dashboard")
        self.assertEqual((home["kpi"]["net_profit_tmt"], home["hidden"]), (0, ["net_profit_tmt", "payroll"]))
        self.assertEqual((home["kpi"]["total_expenses_tmt"], home["tab_counts"]["payroll"]), (730, 0))
        costs = self.get("expenses")
        self.assertEqual((costs["kpi"]["payroll_tmt"], costs["kpi"]["monthly_total_tmt"]), (0, 730))
        everything = json.dumps([home, costs, self.get("transactions")])
        for secret in ("MAAS", "555", "700", "P3"):
            self.assertNotIn(secret, everything)
        for method, path in (("get", "payroll"), ("post", "payroll/approve"), ("post", "payroll/advance")):
            self.assertEqual(self.do(self.accountant, method, f"/accountant/{path}", {}).status_code, 403)

        self.allow_payroll()
        home = self.get("dashboard")
        self.assertEqual((home["kpi"]["net_profit_tmt"], home["hidden"]), (8000 - 1430, []))
        self.assertEqual(self.get("expenses")["kpi"]["payroll_tmt"], 700)
        self.assertEqual(self.get("payroll")["kpi"]["employees_count"], 2)
        self.assertEqual(len(self.get("transactions")), 3)

    def test_salary_advances_waiting_for_tiger_are_hidden_too(self):
        FinanceEntry.objects.create(kind="advance", amount=321, counterparty="Merdan", created_by=self.boss)
        text = json.dumps([self.get("dashboard"), self.get("transactions")])
        self.assertNotIn("321", text)

    def test_only_the_accountant_and_baslyk(self):
        paths = ("dashboard", "balance", "transactions", "accounts", "sales-revenue", "expenses", "reports-tax", "tiger-sync", "settings", "profile")
        for path in paths:
            self.get(path), self.get(path, self.boss)
            for user in (self.seller, self.cashier, self.keeper, self.driver, self.operator):
                self.assertEqual(self.do(user, "get", f"/accountant/{path}").status_code, 403, path)
        role = Role.objects.get(name=Roles.BASH_BUGALTER)
        Role.objects.filter(pk=role.pk).update(access={**role.access, "cashRegister": False})
        self.assertEqual(self.do(self.accountant, "get", "/accountant/dashboard").status_code, 403)

    def test_tiger_address_never_leaves_the_server(self):
        text = json.dumps(self.get("settings"))
        with self.settings(LOGO_TIGER={"HOST": "10.9.8.7", "USER": "hilli_readonly"}):
            text = json.dumps(self.get("settings"))
        for secret in ("10.9.8.7", "hilli_readonly"):
            self.assertNotIn(secret, text)


class FiguresTests(AccountantBase):
    def test_missing_cost_is_not_shown_as_profit(self):
        self.allow_payroll()
        with patch(MODULE + "get_sales_dashboard", return_value=sales(20000.0, 5000.0, 4, costed=14000.0)):
            home = self.get("dashboard")
        self.assertEqual((home["kpi"]["net_profit_tmt"], home["cost_missing"]), (0, True))

    def test_balances_leave_dollars_out(self):
        self.assertEqual(self.get("balance")["total_balance_tmt"], 4000)
        page = self.get("accounts")
        self.assertEqual((page["kpi"]["cash_register_tmt"], page["distribution"]["bank_percent"]), (1000, 75))
        dollars = page["accounts"][1]
        self.assertEqual((dollars["balanceTmt"], dollars["balanceUsd"], dollars["statusNote"]), (0, 50, "50 USD"))
        self.assertEqual([b["accountKey"] for b in self.get("dashboard")["balances"]], ["nagt", "halkbank", "senagat"])

    def test_revenue_and_growth(self):
        order = self.paid(payment_method="card_terminal")
        page = self.get("sales-revenue")
        self.assertEqual((page["kpi"]["monthly_total_tmt"], page["kpi"]["monthly_growth_pct"]), (20000, "+100.0%"))
        self.assertEqual((page["items"][0]["orderCode"], page["items"][0]["paymentType"], page["items"][0]["status"]), (order.code, "Karta", "Garaşylýar"))
        self.assertEqual((page["items"][1]["productName"], page["items"][1]["customerPhone"]), ("DIWAN (+1)", "+993 65 11-22-33"))
        self.assertEqual(page["tab_counts"]["pending"], 1)

    def test_expenses_and_taxes(self):
        page = self.get("expenses")
        self.assertEqual([i["category"] for i in page["items"]], ["Arenda", "Materiallar"])
        self.assertEqual([b["label"] for b in page["breakdown"]], ["BINA KIRA", "NALOG"])
        self.assertEqual(self.get("reports-tax")["kpi"]["paid_tax_tmt"], 230)

    def test_sync_page_checks_the_operators_work(self):
        right, wrong, missing, waiting = (self.paid() for _ in range(4))
        for order, fiche in ((right, "SF9"), (wrong, "SF8"), (missing, "NOPE")):
            self.do(self.operator, "post", f"/crm/tiger-queue/{order.pk}/entered/", {"fiche_no": fiche})
        page = self.get("tiger-sync")
        rows = {r["code"]: (r["status"], r["diffTmt"]) for r in page["records"]}
        self.assertEqual(rows, {right.code: ("Gabat gelýär", 0), wrong.code: ("Tapawut bar", 500), missing.code: ("Tapawut bar", 8500), waiting.code: ("Tapawut bar", 8500)})
        self.assertEqual((page["synced_percent"], page["pending_records"], len(page["alerts"])), (25, 1, 2))

    def test_tiger_down(self):
        with patch(MODULE + "get_money_accounts", side_effect=TigerConnectionError("x")):
            for path in ("dashboard", "balance", "accounts"):
                self.assertEqual(self.do(self.accountant, "get", f"/accountant/{path}").status_code, 503)


class EntryTests(AccountantBase):
    def test_entries_wait_for_the_operator(self):
        body = {"category": "Arenda", "supplier": "Y", "accountLabel": "K1", "amountTmt": 40, "description": "Kärende"}
        self.assertEqual(self.post("expenses", body).data["item"]["status"], "Garaşylýar")
        self.assertEqual(self.post("revenue", {"productName": "Diwan", "paymentType": "Nagt", "amountTmt": 60}).status_code, 201)
        self.assertEqual(self.post("transfers", {"fromAccountId": "K1", "toAccountId": "B1", "amountTmt": 10}).status_code, 201)
        move = {"description": "x", "accountKey": "nagt", "accountLabel": "K1", "amountTmt": -5, "category": "expense"}
        self.assertEqual(self.post("transactions", move).data["transaction"]["amountTmt"], -5)
        self.assertEqual(self.get("balance")["total_balance_tmt"], 4000)  # Tiger decides, not the app
        self.assertEqual(self.get("expenses")["tab_counts"]["pending"], 2)
        self.assertEqual(self.get("dashboard")["tab_counts"]["pending"], 4)

        queue = self.do(self.operator, "get", "/crm/tiger-queue/finance/").data
        self.assertEqual([r["kind"] for r in queue["results"]], ["expense", "income", "transfer", "expense"])
        path = f"/crm/tiger-queue/finance/{queue['results'][0]['id']}/entered/"
        self.assertEqual(self.do(self.accountant, "post", path, {"fiche_no": "1"}).status_code, 403)
        self.assertEqual(self.do(self.operator, "post", path, {"fiche_no": "1"}).status_code, 200)
        self.assertEqual(self.do(self.operator, "post", path, {"fiche_no": "2"}).status_code, 409)
        self.assertEqual(self.get("expenses")["tab_counts"]["pending"], 1)

    def test_bad_entries(self):
        for path, body in (
            ("expenses", {"category": "Arenda", "amountTmt": 0}), ("expenses", {"category": "Zat", "amountTmt": 5}),
            ("revenue", {"productName": "x", "paymentType": "Nagt", "amountTmt": -5}),
            ("transactions", {"description": "x", "amountTmt": 0, "category": "income"}),
            ("transfers", {"fromAccountId": "K1", "toAccountId": "K1", "amountTmt": 5}),
            ("transfers", {"fromAccountId": "K1", "toAccountId": "NO", "amountTmt": 5}),
            ("transfers", {"fromAccountId": "K1", "toAccountId": "K2", "amountTmt": 5}),  # TMT to USD
        ):
            self.assertEqual(self.post(path, body).status_code, 400, (path, body))
        self.assertFalse(FinanceEntry.objects.exists())
        for path in ("accounts", "backup", "tiger-sync/export"):
            self.assertEqual(self.post(path, {}).status_code, 409, path)

    def test_payroll(self):
        self.allow_payroll()
        Staff.objects.filter(pk=self.seller.pk).update(tiger_account_code="335.1")
        page = self.get("payroll")
        first, second = page["employees"]
        self.assertEqual((first["department"], first["netPayTmt"], first["position"]), ("Satyjylar", 2500, "Satyjy"))
        self.assertEqual((second["department"], second["netPayTmt"], second["status"]), ("Kassa & Ofis", -300, "Garaşylýar"))
        res = self.post("payroll/advance", {"employeeId": "335.1", "amountTmt": 200})
        self.assertEqual(res.data["employee"]["waitingAdvanceTmt"], 200)
        self.assertEqual(self.get("payroll")["employees"][0]["advanceTmt"], 1500)
        self.assertEqual(self.post("payroll/advance", {"employeeId": "335.9", "amountTmt": 200}).status_code, 400)
        self.assertEqual(self.post("payroll/approve").data["approvedCount"], 2)
        self.assertEqual(self.post("payroll/approve").status_code, 400)
        self.assertTrue(self.get("payroll")["approved"])
        self.assertEqual(PayrollApproval.objects.get().approved_by, self.accountant)

    def test_tax_note_and_report_to_baslyk(self):
        self.assertFalse(self.get("reports-tax")["tax_submitted"])
        self.assertEqual(self.post("tax/submit", {}).status_code, 201)
        self.assertEqual(self.post("tax/submit", {"title": "NDS", "amountTmt": 5}).data["report"]["title"], "NDS")
        self.assertTrue(self.get("reports-tax")["tax_submitted"])
        self.assertEqual(TaxFiling.objects.count(), 2)

        self.assertEqual(self.post("report/send").status_code, 200)
        text = Message.objects.get().text
        self.assertIn("20 000 TMT", text)
        self.assertIn("730 TMT", text)
        self.assertNotIn("1 430", text)  # payroll is not leaked through the report
        channels = self.do(self.boss, "get", "/chat/channels").data
        self.assertEqual(channels["totalUnread"], 1)
        Staff.objects.filter(pk=self.boss.pk).update(is_active=False)
        self.assertEqual(self.post("report/send").status_code, 400)

    def test_settings_and_connection(self):
        body = {"finance": {"payrollDay": "25", "autoPushTiger": True}, "tiger": {"apiBaseUrl": "http://x"}, "twoFactorEnabled": True, "notifications": {"newSalePayment": False}}
        saved = self.do(self.accountant, "patch", "/accountant/settings", body).data["settings"]
        self.assertEqual((saved["finance"]["payrollDay"], saved["finance"]["autoPushTiger"]), ("25", False))
        self.assertEqual((saved["tiger"]["apiBaseUrl"], saved["security"]["twoFactorEnabled"]), ("", False))
        self.assertFalse(saved["notifications"]["newSalePayment"])
        with patch(MODULE + "tiger_latency_ms", return_value=9):
            for path in ("tiger-test", "tiger-sync/force"):
                self.assertEqual(self.post(path).data["latencyMs"], 9)
