"""Saýlan app step 5: commercial director. Tiger is replaced by small fixed answers."""

import json
from decimal import Decimal
from unittest.mock import patch

from django.utils import timezone

from chat.models import Message
from crm.models import Contract, Customer, DiscountRequest, ItemPolicy, Order, PriceChange, SalesTarget
from crm.tests_app_accountant import sales
from crm.tests_app_orders import CHAIR, SOFA, OrderBase
from hr.models import Task
from tiger.client import TigerConnectionError
from users.enums import Roles
from users.models import Role, Staff
from users.tests_app_api import make_staff

MODULE = "api.v1.app.commercial."
PAGES = ("dashboard", "sellers", "logo-tiger/operations", "pricing", "customers", "reports",
         "settings", "profile")


def seller_row(ref, name, amount, count):
    return {"ref": ref, "code": name, "name": name, "net_revenue": amount, "invoice_count": count}


def group(name, revenue, cost, costed):
    return {"category": name, "net_revenue": revenue, "total_cost": cost, "costed_revenue": costed,
            "invoice_count": 2}


def client(code, name, phone, month_sales=0.0, created="2025-05-01"):
    return {"ref": 1, "code": code, "name": name, "phone": phone, "city": "", "created": created,
            "total_sales": 9000.0, "month_sales": month_sales, "invoice_count": 3,
            "last_date": "2026-12-20", "seller": "TAYMAZ"}


class CommercialBase(OrderBase):
    def setUp(self):
        super().setUp()
        self.director = make_staff("aman", Roles.KOMMERSIAL_DIREKTOR, first_name="Aman")
        Staff.objects.filter(pk=self.seller.pk).update(tiger_salesman_ref=5)
        products = {"S1": SOFA, "C1": CHAIR}
        self.groups = [group("DIWANLAR", 15000.0, 9000.0, 15000.0), group("", 5000.0, 3000.0, 5000.0)]
        answers = {
            MODULE + "get_sales_dashboard": lambda *a: sales(20000.0, 12000.0, 4),
            MODULE + "get_sales_by_category": lambda *a: self.groups,
            MODULE + "get_sales_documents": lambda *a, **k: [
                {"ref": 9, "code": "SF9", "date": timezone.localdate().isoformat(), "amount": 8500.0,
                 "customer": "G", "phone": "", "seller": "TAYMAZ", "line_count": 1, "product": "D"}],
            MODULE + "get_customers": lambda *a: [
                client("120.1", "Gurban", "8 65 11 22 33", 5000.0), client("120.2", "Maral", "")],
            MODULE + "get_item_costs": lambda: {"S1": 5100.0},
            MODULE + "get_products": lambda **k: [SOFA, CHAIR],
            MODULE + "get_product": products.get,
            MODULE + "get_invoice_totals": lambda codes: {"SF9": 8500.0, "SF8": 8000.0},
            MODULE + "tiger_latency_ms": lambda: 3,
            "api.v1.crm.tiger_queue.get_product": products.get,
            "api.v1.app.sellers.get_sales_by_seller": lambda *a: [
                seller_row(5, "MERDAN", 9000.0, 3), seller_row(7, "TAYMAZ", 11000.0, 1),
                seller_row(0, "", 10.0, 1)],
        }
        for name, answer in answers.items():
            patcher = patch(name, side_effect=answer)
            patcher.start()
            self.addCleanup(patcher.stop)

    def get(self, path, user=None):
        res = self.do(user or self.director, "get", f"/commercial/{path}")
        self.assertEqual(res.status_code, 200, res.data)
        return res.data

    def send(self, method, path, data=None, user=None, code=200):
        res = self.do(user or self.director, method, f"/commercial/{path}", data or {})
        self.assertEqual(res.status_code, code, res.data)
        return res.data

    def ask(self, percent=5, **data):
        res = self.do(self.seller, "post", "/seller/discount-requests",
                      {"item_id": "S1", "percent": percent, **data})
        self.assertEqual(res.status_code, 201, res.data)
        return DiscountRequest.objects.get(pk=res.data["request"]["id"])

    def switch(self, **access):
        role = Role.objects.get(name=Roles.KOMMERSIAL_DIREKTOR)
        role.access = {**role.access, **access}
        role.save()


class AccessTests(CommercialBase):
    def test_only_the_director_and_baslyk(self):
        for page in PAGES:
            self.get(page), self.get(page, self.boss)
            for user in (self.seller, self.cashier, self.keeper, self.driver, self.operator):
                self.assertEqual(self.do(user, "get", f"/commercial/{page}").status_code, 403, page)

    def test_switches(self):
        row = self.ask()
        self.switch(pricesDiscounts=False)
        self.send("post", f"approvals/d{row.pk}/approve", code=403)
        self.send("post", f"discounts/d{row.pk}/decision", {"decision": "approve"}, code=403)
        self.send("patch", "pricing/S1", {"salePriceTmt": 1}, code=403)
        self.send("post", "contracts", {}, code=403)
        self.switch(createEdit=False)
        self.send("patch", "sellers/t7/target", {"planTmt": 1}, code=403)
        self.switch(salesOrders=False)
        self.send("get", "dashboard", code=403)

    def test_cost_and_profit_stay_hidden_until_baslyk_allows(self):
        self.ask()
        prices, report = self.get("pricing"), self.get("reports")
        self.assertEqual((prices["hidden"], report["hidden"]), (["cost", "margin"], ["profit", "margin"]))
        self.assertNotIn("5100", json.dumps(prices))
        self.assertEqual((prices["products"][0]["marginPercent"], report["kpi"]["netProfitTmt"]), (0, 0))
        self.assertEqual({c["netProfitTmt"] for c in report["categories"]}, {0})
        self.send("post", "reports/send-to-boss", {"period": ""})
        self.assertNotIn("8 000", Message.objects.get().text)

        self.switch(accountingPayroll=True)
        prices, report = self.get("pricing"), self.get("reports")
        self.assertEqual((prices["products"][0]["costTmt"], prices["products"][0]["marginPercent"]), (5100, 40))
        self.assertEqual(prices["discountRequests"][0]["remainingMarginPercent"], 36.8)
        self.assertEqual((report["kpi"]["netProfitTmt"], report["kpi"]["avgMarginPercent"]), (8000, 40))

    def test_missing_cost_is_not_shown_as_profit(self):
        self.switch(accountingPayroll=True)
        self.groups = [group("DIWANLAR", 20000.0, 0.0, 0.0)]
        report = self.get("reports")
        self.assertEqual((report["kpi"]["netProfitTmt"], report["costMissing"]), (0, True))
        self.assertEqual(report["categories"][0]["netProfitTmt"], 0)

    def test_tiger_down(self):
        down = TigerConnectionError("down")
        with patch(MODULE + "get_sales_dashboard", side_effect=down), \
                patch(MODULE + "tiger_latency_ms", side_effect=down):
            self.send("get", "dashboard", code=503)
            self.assertIn("bermeýär", self.get("logo-tiger/operations")["apiBannerText"])
            self.send("post", "logo-tiger/sync", code=503)


class SellerTests(CommercialBase):
    def test_sellers_from_tiger_and_from_the_app(self):
        self.paid(seller=self.jemal)
        rows = {s["name"]: s for s in self.get("sellers")["sellers"]}
        self.assertEqual(set(rows), {"Merdan K.", "TAYMAZ", "Jemal"})
        self.assertEqual((rows["Merdan K."]["id"], rows["TAYMAZ"]["id"]), (str(self.seller.pk), "t7"))
        self.assertEqual((rows["Merdan K."]["achievedTmt"], rows["Jemal"]["achievedTmt"]), (9000, 8500))
        self.assertEqual(rows["TAYMAZ"]["status"], "Meýilnama ýok")
        self.assertEqual(self.get("sellers")["kpi"]["totalAchievedTmt"], 20000)  # Tiger's own total

    def test_plan_reaches_the_seller(self):
        self.send("patch", f"sellers/{self.seller.pk}/target", {"planTmt": 10000})
        self.assertEqual(self.get("sellers")["kpi"]["completionPercent"], 90)  # planned sellers only
        self.send("patch", "sellers/t7/target", {"planTmt": 11000})
        page = self.get("sellers")
        rows = {s["name"]: s for s in page["sellers"]}
        self.assertEqual((rows["Merdan K."]["progressPercent"], rows["Merdan K."]["status"]), (90, "Ýokary"))
        self.assertEqual(rows["TAYMAZ"]["status"], "Öňdebaryjy")
        self.assertEqual((page["kpi"]["totalPlanTmt"], page["kpi"]["completionPercent"]), (21000, 95.2))
        bonus = self.do(self.seller, "get", "/seller/bonuses").data["summary"]
        self.assertEqual((bonus["plan_pct"], bonus["plan_target_tmt"], bonus["monthly_bonus_tmt"]), (90, 10000, 0))
        self.assertIn(self.do(self.seller, "get", "/seller/dashboard").data["plan_tmt"], (323, 333, 345, 357))
        self.assertEqual(self.do(self.jemal, "get", "/seller/dashboard").data["plan_tmt"], 0)
        self.send("patch", "sellers/999/target", {"planTmt": 1}, code=404)
        self.send("patch", "sellers/t7/target", {"planTmt": -1}, code=400)

    def test_plan_survives_linking_to_tiger_and_months_are_separate(self):
        self.send("patch", f"sellers/{self.jemal.pk}/target", {"planTmt": 700})
        self.assertEqual(SalesTarget.objects.get().seller_key, f"s{self.jemal.pk}")
        Staff.objects.filter(pk=self.jemal.pk).update(tiger_salesman_ref=7)
        row = next(s for s in self.get("sellers")["sellers"] if s["name"] == "Jemal")
        self.assertEqual((row["planTmt"], row["achievedTmt"]), (700, 11000))
        months = self.get("sellers")["availableMonths"]
        older = self.get(f"sellers?month={months[1]['value']}")
        self.assertEqual((older["month"], older["kpi"]["totalPlanTmt"]), (months[1]["value"], 0))
        self.assertEqual(self.get("sellers?month=1999-13")["month"], months[0]["value"])

    def test_directives_only_to_own_people(self):
        self.send("post", f"sellers/{self.seller.pk}/directive",
                  {"title": "Jaň et", "note": "VIP", "planTmt": 5000}, code=201)
        mine = self.do(self.seller, "get", "/seller/directives").data["items"][0]
        self.assertEqual(mine["text"], "Jaň et\nVIP\nAýlyk meýilnama: 5 000 TMT")
        self.assertIn("Kommersiýa", mine["author"])
        self.assertEqual(self.get("sellers")["directives"][0]["status"], "Aktiw")
        self.do(self.seller, "patch", f"/seller/directives/{mine['id']}/status", {"status": "Tamamlandy"})
        self.assertEqual(self.get("sellers")["directives"][0]["status"], "Ýerine ýetirildi")

        body = {"recipientId": str(self.operator.pk), "title": "Baha giriz", "planTargetTmt": 9}
        self.send("post", "directives", body, code=201)
        self.assertEqual(SalesTarget.objects.count(), 1)
        before = Task.objects.count()
        for wrong in (str(self.cashier.pk), str(self.boss.pk), "op-rowsen", "t7"):
            self.send("post", "directives", {**body, "recipientId": wrong}, code=400)
        self.send("post", "directives", {**body, "dueDate": "2020-01-01"}, code=400)
        self.assertEqual((Task.objects.count(), SalesTarget.objects.count()), (before, 1))


class DiscountTests(CommercialBase):
    def test_from_request_to_cheaper_sale(self):
        row = self.ask(5, quantity=2, customer_name="Serdar")
        self.assertEqual(self.sell(quantity=2, discount_request_id=row.pk).status_code, 400)
        item = self.get("dashboard")["approvals"][0]
        self.assertEqual((item["id"], item["summary"]), (f"d{row.pk}", "17 000 TMT ýerine 16 150 TMT. Müşderi: Serdar"))
        shown = self.get("pricing")
        self.assertEqual(shown["discountRequests"][0]["finalPriceTmt"], 16150)
        self.assertEqual([p["status"] for p in shown["products"]], ["5% Sorag", "Aktiw"])
        done = self.send("post", f"approvals/d{row.pk}/approve")
        self.assertEqual(done["pendingCount"], 0)
        self.send("post", f"approvals/d{row.pk}/reject", code=409)

        self.assertEqual(self.sell(quantity=3, discount_request_id=row.pk).status_code, 400)
        self.assertEqual(self.sell(self.jemal, discount_request_id=row.pk).status_code, 400)
        order = self.order(quantity=2, discount_request_id=row.pk)
        self.assertEqual((order.unit_price, order.amount), (Decimal("8075.00"), Decimal("16150.00")))
        self.assertEqual(self.sell(discount_request_id=row.pk).status_code, 400)  # one sale only
        self.assertEqual(self.order().unit_price, 8500)

        self.do(self.cashier, "post", f"/cashier/payments/{order.pk}/accept")
        queue = self.do(self.operator, "get", "/crm/tiger-queue/").data["results"][0]
        self.assertEqual((queue["discount_percent"], queue["amount"]), (5, Decimal("16150.00")))

    def test_discount_returns_when_the_cashier_rejects(self):
        row = self.ask()
        self.send("post", f"discounts/d{row.pk}/decision", {"decision": "approve"})
        order = self.order(discount_request_id=row.pk)
        self.do(self.cashier, "post", f"/cashier/payments/{order.pk}/reject", {})
        self.order(discount_request_id=row.pk)

    def test_above_ten_percent_is_for_baslyk(self):
        low, high = self.ask(10), self.ask("10.01")
        self.send("post", f"approvals/d{low.pk}/approve")
        self.assertIn("Başlyk", self.get("dashboard")["approvals"][0]["detailNote"])
        self.send("post", f"approvals/d{high.pk}/approve", code=403)
        self.send("post", f"approvals/d{high.pk}/approve", user=self.boss)
        # A stricter limit on one product counts too
        self.send("patch", "pricing/S1", {"salePriceTmt": 8500, "maxDiscountPercent": 3})
        self.send("post", f"approvals/d{self.ask(4).pk}/approve", code=403)
        self.send("post", f"approvals/d{self.ask(4).pk}/reject")  # refusing is always possible

    def test_nobody_approves_their_own_request(self):
        self.director.roles.add(Role.objects.get(name=Roles.SATYJY))
        res = self.do(self.director, "post", "/seller/discount-requests", {"item_id": "S1", "percent": 5})
        self.send("post", f"approvals/d{res.data['request']['id']}/approve", code=403)

    def test_wrong_input(self):
        for body in ({"item_id": "S1", "percent": 0}, {"item_id": "S1", "percent": 100},
                     {"item_id": "C1", "percent": 5}, {"item_id": "X", "percent": 5}):
            self.assertEqual(self.do(self.seller, "post", "/seller/discount-requests", body).status_code, 400)
        for pk in ("d999", "x1", "d", "12"):
            self.send("post", f"approvals/{pk}/approve", code=404)
        self.assertEqual(self.do(self.jemal, "get", "/seller/discount-requests").data, [])


class PriceTests(CommercialBase):
    def test_new_price_waits_for_the_operator(self):
        self.send("patch", "pricing/S1", {"salePriceTmt": 9000, "maxDiscountPercent": 10})
        self.send("patch", "pricing/S1", {"salePriceTmt": 9100, "maxDiscountPercent": 10})
        self.assertFalse(ItemPolicy.objects.exists())
        self.assertEqual(self.order().unit_price, 8500)
        rows = self.do(self.operator, "get", "/crm/tiger-queue/prices/").data["results"]
        self.assertEqual([r["new_price"] for r in rows], [Decimal("9100.00")])  # only the newest
        path = f"/crm/tiger-queue/prices/{rows[0]['id']}/entered/"
        self.assertEqual(self.do(self.operator, "post", path, {"fiche_no": "1"}).status_code, 200)
        page = self.get("logo-tiger/operations")
        self.assertEqual((page["kpi"]["updatedSkuCount"], page["operations"][0]["status"]), (1, "✓ Aktiw"))

    def test_limit_above_ten_needs_baslyk(self):
        body = {"salePriceTmt": 8500, "maxDiscountPercent": 15}
        self.send("patch", "pricing/S1", body, code=403)
        self.send("patch", "pricing/S1", body, user=self.boss)
        self.send("patch", "pricing/S1", body)  # sending the same limit back changes nothing
        self.assertFalse(PriceChange.objects.exists())
        self.send("patch", "pricing/NOPE", body, code=404)

    def test_operator_proposes_and_director_decides(self):
        ids = []
        for price in (8600, 8700):
            res = self.do(self.operator, "post", "/crm/tiger-queue/prices/", {"item_code": "S1", "new_price": price})
            self.assertEqual(res.status_code, 201, res.data)
            ids.append(res.data["id"])
        self.assertEqual(self.do(self.operator, "get", "/crm/tiger-queue/prices/").data["count"], 0)
        entered = self.do(self.operator, "post", f"/crm/tiger-queue/prices/{ids[0]}/entered/", {"fiche_no": "1"})
        self.assertEqual(entered.status_code, 404)  # not approved yet
        self.assertEqual(self.get("logo-tiger/operations")["counts"]["pending"], 2)
        self.send("post", f"logo-tiger/price-lists/p{ids[0]}/approve")
        self.send("post", f"logo-tiger/operations/p{ids[1]}/reject")
        self.assertEqual(self.do(self.operator, "get", "/crm/tiger-queue/prices/").data["count"], 1)
        self.send("post", f"logo-tiger/price-lists/d{self.ask().pk}/approve", code=404)
        self.assertEqual(self.do(self.seller, "get", "/crm/tiger-queue/prices/").status_code, 403)

    def test_approving_a_proposal_leaves_one_price_for_the_operator(self):
        for price in (8600, 8700):
            res = self.do(self.operator, "post", "/crm/tiger-queue/prices/", {"item_code": "S1", "new_price": price})
            self.send("post", f"approvals/p{res.data['id']}/approve")
        rows = self.do(self.operator, "get", "/crm/tiger-queue/prices/").data["results"]
        self.assertEqual([r["new_price"] for r in rows], [Decimal("8700.00")])


class OperatorPanelTests(CommercialBase):
    """The Tiger operator signs in to the app with a panel of their own."""

    def test_panel_opens_the_lists_until_it_is_switched_off(self):
        self.client.force_authenticate(None)
        user = self.login("oper").data["user"]
        self.assertEqual((user["role"], user["titleTm"]), ("TIGER_OPERATOR", "Logo Tiger operatory"))
        for page in ("", "movements/", "finance/", "prices/", "customers/", "contracts/"):
            path = f"/crm/tiger-queue/{page}"
            self.assertEqual(self.do(self.operator, "get", path).status_code, 200)
            self.assertEqual(self.do(self.boss, "get", path).status_code, 200)
            self.assertEqual(self.do(self.seller, "get", path).status_code, 403)
        self.assertEqual(self.do(self.operator, "get", "/seller/dashboard").status_code, 403)
        res = self.do(self.boss, "post", "/boss/employees", {"fullName": "Selbi O", "phone": "+993 61 00-00-07", "roleKey": "TIGER_OPERATOR"})
        self.assertEqual(res.status_code, 201, res.data)
        self.do(self.boss, "post", "/boss/directives", {"employee_id": "dept-tiger", "text": "Giriz"})
        self.assertEqual(len(self.do(self.operator, "get", "/seller/directives").data["items"]), 1)
        self.assertEqual(self.do(self.boss, "patch", "/boss/rbac/roles/role-tiger-operator/toggle", {"enabled": False}).status_code, 200)
        self.assertEqual(self.do(self.operator, "get", "/crm/tiger-queue/").status_code, 403)


class CustomerTests(CommercialBase):
    def add(self, code=201, **data):
        return self.send("post", "customers", {"name": "Täze", "phone": "+993 61 00-00-01", **data}, code=code)

    def test_new_customer_waits_then_merges_with_tiger(self):
        self.add(type="VIP Müşderi")
        page = self.get("customers")
        self.assertEqual((page["customers"][0]["name"], page["kpi"]["totalCustomersCount"]), ("Täze", 3))
        self.assertEqual(self.get("customers?segment=vip")["customers"][0]["phone"], "+993 61 00-00-01")
        pk = Customer.objects.get().pk
        self.do(self.operator, "post", f"/crm/tiger-queue/customers/{pk}/entered/", {"fiche_no": "120.2"})
        page = self.get("customers")
        self.assertEqual(page["kpi"]["totalCustomersCount"], 2)
        self.assertEqual({c["name"]: c["type"] for c in page["customers"]}["Maral"], "VIP Müşderi")

    def test_known_phone_marks_the_tiger_customer(self):
        self.add(name="Gurban B", phone="+993 65 11-22-33", type="Korporatiw", companyName="HJ")
        self.assertEqual(self.do(self.operator, "get", "/crm/tiger-queue/customers/").data["count"], 0)
        page = self.get("customers?segment=vip")
        self.assertEqual([(c["code"], c["isCompany"]) for c in page["customers"]], [("120.1", True)])
        self.assertEqual(page["kpi"]["vipSalesSharePercent"], 25)
        self.assertEqual(self.get("reports")["kpi"]["vipSalesTmt"], 5000)
        self.add(name="Gurban", phone="65112233", type="Bölekleýin")
        self.assertEqual((Customer.objects.count(), self.get("customers")["kpi"]["vipCorporateCount"]), (1, 0))

    def test_phone_rules(self):
        self.add(phone="+993 65 ")
        self.add(phone="")
        self.assertEqual(Customer.objects.filter(phone="").count(), 2)
        self.add(phone="123456", code=400)

    def test_contract(self):
        body = {"customerName": "gurban", "contractType": "B2B", "plannedAmountTmt": 5000, "discountPercent": 7}
        self.send("post", "contracts", body, code=201)
        self.send("post", "contracts", {**body, "discountPercent": 11}, code=403)
        row = self.get("customers?status=Şertnamaly")["customers"]
        self.assertEqual([(r["name"], r["personalDiscountLabel"]) for r in row], [("Gurban", "7% (Şertnama)")])
        path = f"/crm/tiger-queue/contracts/{Contract.objects.get().pk}/entered/"
        self.assertEqual(self.do(self.operator, "post", path, {"fiche_no": "A"}).status_code, 200)
        self.assertEqual(self.do(self.operator, "post", path, {"fiche_no": "A"}).status_code, 409)


class OtherPagesTests(CommercialBase):
    def test_a_sale_is_listed_once(self):
        order = self.paid()
        page = self.get("dashboard")
        self.assertEqual([o["orderCode"] for o in page["orders"]], [order.code, "SF9"])
        self.assertEqual((page["kpi"]["todayOrdersCount"], page["logoTigerSyncBanner"]["synced"]), (2, False))
        self.do(self.operator, "post", f"/crm/tiger-queue/{order.pk}/entered/", {"fiche_no": "SF9"})
        page = self.get("dashboard")
        self.assertEqual([o["orderCode"] for o in page["orders"]], ["SF9"])
        self.assertTrue(page["logoTigerSyncBanner"]["synced"])
        Order.objects.update(tiger_fiche_no="SF8")
        self.assertEqual(self.get("reports")["logoTigerReconciliation"]["discrepanciesCount"], 1)

    def test_report_goes_to_baslyk(self):
        self.send("post", "reports/send-to-boss", {"period": timezone.localdate().strftime("%Y-%m")})
        message = Message.objects.get()
        self.assertIn("20 000 TMT (4 faktura)", message.text)
        self.assertIn(self.boss, message.chat.participants.all())
        self.send("get", "reports/export?format=pdf", code=409)

    def test_settings_and_profile(self):
        data = self.send("patch", "settings", {"monthlyPlanSplit": "X", "twoFactorWhatsApp": True})["settings"]
        self.assertEqual((data["settings"]["monthlyPlanSplit"], data["settings"]["twoFactorWhatsApp"]), ("X", False))
        self.send("patch", "profile", {"phone": "+993 61 22-33-44"})
        self.assertEqual(self.get("profile")["fields"][2]["value"], "+993 61 22-33-44")
        for path in ("refresh-prices", "sync", "test-connection"):
            self.assertTrue(self.send("post", f"logo-tiger/{path}")["success"])
