"""Saýlan app step 3: one order through seller, cashier, warehouse and driver."""

from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

from django.utils import timezone

from crm.enums import OrderStatus
from crm.models import Lead, Order, ZReport
from tiger.client import TigerConnectionError
from users.enums import Roles
from users.models import Role, Staff
from users.tests_app_api import AppBase, make_staff

SOFA = {"code": "S1", "name": "DIWAN LOFT", "category": "DIWANLAR", "unit": "SANY",
        "price": 8500.0, "stock": 5.0, "shop_stock": 2.0}
CHAIR = {"code": "C1", "name": "STUL", "category": "STULLAR", "unit": "SANY",
         "price": None, "stock": 1.0, "shop_stock": 0.0}


class OrderBase(AppBase):
    def setUp(self):
        super().setUp()
        self.jemal = make_staff("jemal", Roles.SATYJY, first_name="Jemal")
        self.cashier = make_staff("ayna", Roles.KASSIR, first_name="Aýna")
        self.cashier2 = make_staff("guwanc", Roles.KASSIR)
        self.keeper = make_staff("myrat", Roles.SKLADCY, first_name="Myrat")
        self.driver = make_staff("serdar", Roles.SURUJI, first_name="Serdar", phone_number="65446688")
        self.driver2 = make_staff("batyr", Roles.YUKCI)
        self.operator = make_staff("oper", Roles.OPERATOR_TIGER)
        products = {"S1": SOFA, "C1": CHAIR}
        for target, value in (
            ("api.v1.app.seller.get_product", {"side_effect": products.get}),
            ("api.v1.app.seller.get_products", {"return_value": [SOFA, CHAIR]}),
            ("api.v1.app.warehouse.get_products", {"return_value": [SOFA, CHAIR]}),
            ("api.v1.app.sellers.get_sales_by_seller", {"return_value": []}),
        ):
            patcher = patch(target, **value)
            patcher.start()
            self.addCleanup(patcher.stop)

    def do(self, user, method, path, data=None):
        self.client.force_authenticate(user=user and Staff.objects.get(pk=user.pk))
        return self.call(method, path, data)

    def sell(self, seller=None, **data):
        body = {"customer_name": "Gurban B.", "phone": "+993 65 11-22-33", "item_id": "S1",
                "quantity": 1, "payment_method": "cash", "note": "30 mkr, jaý 12", **data}
        return self.do(seller or self.seller, "post", "/seller/sales", body)

    def order(self, **data) -> Order:
        res = self.sell(**data)
        self.assertEqual(res.status_code, 201, res.data)
        return Order.objects.get(pk=res.data["sale"]["id"])

    def paid(self, cashier=None, **data) -> Order:
        order = self.order(**data)
        res = self.do(cashier or self.cashier, "post", f"/cashier/payments/{order.pk}/accept")
        self.assertEqual(res.status_code, 201, res.data)
        return order

    def loaded(self) -> Order:
        order = self.paid()
        self.assertEqual(
            self.do(self.keeper, "post", f"/warehouse/loading/{order.pk}/dispatch").status_code, 200
        )
        return order


class FullChainTests(OrderBase):
    def label(self, pk):
        items = self.do(self.seller, "get", "/seller/sales").data["items"]
        return next(i["statusLabel"] for i in items if i["id"] == str(pk))

    def test_sale_travels_through_all_four_panels(self):
        order = self.order(quantity=2)
        self.assertEqual((order.amount, order.seller), (Decimal("17000"), self.seller))
        self.assertEqual(self.label(order.pk), "Kassire iberildi")
        self.assertEqual(self.do(self.keeper, "get", "/warehouse/loading").data["orders"], [])

        pending = self.do(self.cashier, "get", "/cashier/pending-payments").data
        self.assertEqual(pending["summary"]["pending_total_tmt"], 17000)
        self.assertEqual(pending["items"][0]["customerPhone"], "+993 65 11-22-33")
        res = self.do(self.cashier, "post", f"/cashier/payments/{order.pk}/confirm",
                      {"payment_method": "Karta terminal", "sync_logo_tiger": True})
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["receipt"]["paymentMethod"], "Karta terminal")
        self.assertFalse(res.data["tiger_synced"])  # nobody has entered it in Tiger yet
        self.assertEqual(self.label(order.pk), "Kassirde (Tölenildi)")

        row = self.do(self.keeper, "get", "/warehouse/loading").data["orders"][0]
        self.assertEqual((row["status"], row["address"]), ("Bron edildi", "30 mkr, jaý 12"))
        self.do(self.keeper, "post", f"/warehouse/orders/{order.pk}/prepare", {})
        res = self.do(self.keeper, "patch", f"/warehouse/loading/{order.pk}/checklist",
                      {"itemId": "c1", "checked": True})
        self.assertEqual([c["checked"] for c in res.data["order"]["checklist"]],
                         [True, False, False, False])
        self.assertEqual(self.do(self.driver, "get", "/delivery/orders").data, [])
        res = self.do(self.keeper, "post", f"/warehouse/loading/{order.pk}/dispatch")
        self.assertEqual(res.data["order"]["status"], "Ýüklendi ✓")

        path = f"/delivery/orders/{order.pk}"
        self.assertEqual(self.do(self.driver, "get", "/delivery/orders").data[0]["status"], "Ýüklenen")
        for step, expected in (("loaded", "Ýüklenen"), ("departed", "Ýolda"), ("installed", "Gurnaldy")):
            res = self.do(self.driver, "patch", f"{path}/step", {"step": step})
            self.assertEqual(res.data["order"]["status"], expected)
        row = self.do(self.keeper, "get", "/warehouse/loading").data["orders"][0]
        self.assertEqual(row["driverPhone"], "+993 65 44-66-88")
        self.do(self.driver, "post", f"{path}/signature", {"signerName": "Gurban", "method": "Skanirle"})
        res = self.do(self.driver, "post", f"{path}/complete", {"note": "Bolýar"})
        self.assertTrue(res.data["order"]["signatureCaptured"])
        self.assertFalse(res.data["order"]["hasPhotoProof"])
        self.assertEqual(self.label(order.pk), "Gurnaldy / Tamam")

        kpi = self.do(self.driver, "get", "/delivery/dashboard").data["kpi"]
        self.assertEqual((kpi["todayTotalOrders"], kpi["completedOrders"]), (1, 1))

    def test_steps_cannot_be_skipped_or_repeated(self):
        order = self.order()
        for user, method, path, data in (
            (self.keeper, "post", f"/warehouse/loading/{order.pk}/dispatch", None),
            (self.keeper, "patch", f"/warehouse/loading/{order.pk}/checklist",
             {"itemId": "c1", "checked": True}),
        ):
            res = self.do(user, method, path, data)
            self.assertEqual((res.status_code, res.data["code"]), (409, "order_state"))
        accept = f"/cashier/payments/{order.pk}/accept"
        self.assertEqual(self.do(self.cashier, "post", accept).status_code, 201)
        self.assertEqual(self.do(self.cashier2, "post", accept).status_code, 409)
        self.assertEqual(
            self.do(self.cashier, "post", f"/cashier/payments/{order.pk}/reject", {}).status_code, 409
        )
        self.do(self.keeper, "post", f"/warehouse/loading/{order.pk}/dispatch")
        path = f"/delivery/orders/{order.pk}"
        self.assertEqual(self.do(self.driver, "patch", f"{path}/step", {"step": "installed"}).status_code, 409)
        self.assertEqual(self.do(self.driver, "post", f"{path}/complete", {}).status_code, 409)
        self.assertEqual(self.do(self.driver, "patch", f"{path}/step", {"step": "photo_uploaded"}).status_code, 400)

    def test_first_driver_owns_the_order(self):
        order = self.loaded()
        path = f"/delivery/orders/{order.pk}"
        for driver in (self.driver, self.driver2):
            self.assertEqual(len(self.do(driver, "get", "/delivery/orders").data), 1)
        self.do(self.driver, "patch", f"{path}/step", {"step": "loaded"})
        self.assertEqual(self.do(self.driver2, "get", "/delivery/orders").data, [])
        for method, suffix, data in (("patch", "step", {"step": "departed"}), ("post", "complete", {}),
                                     ("post", "signature", {"signerName": "x"})):
            self.assertEqual(self.do(self.driver2, method, f"{path}/{suffix}", data).status_code, 404)
        self.assertEqual(self.do(self.driver, "patch", f"{path}/step", {"step": "departed"}).status_code, 200)

    def test_rejected_sale_stops_and_frees_stock(self):
        order = self.order()
        self.assertEqual(self.do(self.seller, "get", "/inventory/S1").data["stock"], 4)
        res = self.do(self.cashier, "post", f"/cashier/payments/{order.pk}/reject", {"reason": "Pul ýok"})
        self.assertEqual(res.data, {"success": True, "order_id": str(order.pk)})
        self.assertEqual(self.do(self.seller, "get", "/inventory/S1").data["stock"], 5)
        self.assertEqual(self.label(order.pk), "Kassir ret etdi")
        self.assertEqual(self.do(self.seller, "get", "/seller/sales").data["summary"]["today_tmt"], 0)


class SellerTests(OrderBase):
    def test_inventory(self):
        data = self.do(self.seller, "get", "/inventory").data
        self.assertEqual([i["id"] for i in data], ["S1", "C1"])
        self.assertEqual(
            (data[0]["priceTmt"], data[0]["stock"], data[0]["showroomStock"], data[0]["warehouseStock"]),
            (8500, 5, 2, 3),
        )
        self.client.force_authenticate(user=Staff.objects.get(pk=self.seller.pk))
        get = lambda **q: [i["id"] for i in self.client.get("/api/v1/inventory", q).data]
        self.assertEqual(get(category="STULLAR"), ["C1"])
        self.assertEqual((get(status="low_stock"), get(status="in_stock")), (["C1"], ["S1"]))
        self.assertEqual(self.do(self.seller, "get", "/inventory/nope").status_code, 404)

    def test_price_is_never_taken_from_the_request(self):
        order = self.order(amount_tmt=1, unit_price=1, price=1)
        self.assertEqual(order.amount, Decimal("8500"))

    def test_bad_sales(self):
        for data in ({"item_id": "nope"}, {"item_id": "C1"}, {"quantity": 0}, {"quantity": -2},
                     {"payment_method": "gold"}, {"customer_name": ""}):
            self.assertEqual(self.sell(**data).status_code, 400, data)
        with patch("api.v1.app.seller.get_product", side_effect=TigerConnectionError("x")):
            self.assertEqual(self.sell().status_code, 503)
        self.assertFalse(Order.objects.exists())

    def test_sellers_see_only_their_own_sales(self):
        self.order()
        self.assertEqual(self.do(self.jemal, "get", "/seller/sales").data["items"], [])
        self.assertEqual(self.do(self.jemal, "get", "/seller/dashboard").data["sales_today"], 0)
        self.assertEqual(len(self.do(self.boss, "get", "/seller/sales").data["items"]), 1)

    def test_quick_lead_visits_and_dashboard(self):
        lead = {"status_label": "x", "item_id": "S1", "phone": "65112233"}
        res = self.do(self.seller, "post", "/seller/quick-lead", {**lead, "mode": "sale"})
        self.assertEqual((res.status_code, res.data["lead"]["amount_tmt"]), (201, 8500))
        self.do(self.seller, "post", "/seller/quick-lead", {**lead, "mode": "inquiry"})
        res = self.do(self.seller, "post", "/seller/customers", {"type": "visit", "phone": ""})
        self.assertEqual(res.status_code, 201)
        self.assertEqual((Order.objects.count(), Lead.objects.count()), (1, 2))
        data = self.do(self.seller, "get", "/seller/dashboard").data
        self.assertEqual(
            (data["sales_today"], data["customers_served"], data["inquiry_count"], data["bought_count"]),
            (8500, 3, 1, 1),
        )


class CashierTests(OrderBase):
    def test_money_by_method_and_z_report(self):
        self.paid()
        self.paid(payment_method="card_terminal")
        self.paid(payment_method="installment")
        online = self.order(payment_method="cash")
        self.do(self.cashier, "post", f"/cashier/payments/{online.pk}/confirm",
                {"payment_method": "Bank geçirim"})
        manual = {"productName": "Tumboçka", "amountTmt": 99.5, "paymentMethod": "Nagt"}
        self.assertEqual(self.do(self.cashier, "post", "/cashier/payments/manual", manual).status_code, 201)

        kpi = self.do(self.cashier, "get", "/cashier/dashboard").data["kpi"]
        self.assertEqual((kpi["cash_tmt"], kpi["card_tmt"]), (8599.5, 17000))
        self.assertEqual((kpi["total_register_tmt"], kpi["confirmed_receipts_count"]), (25599.5, 5))
        z = self.do(self.cashier, "get", "/cashier/z-report").data
        self.assertEqual((z["breakdown"]["pos_sales_tmt"], z["breakdown"]["online_sales_tmt"]), (8500, 8500))
        self.assertFalse(z["kpi"]["is_closed"])
        self.assertEqual(self.do(self.cashier, "get", "/cashier/x-report").data["expected_drawer_tmt"], 8599.5)

        res = self.do(self.cashier, "post", "/cashier/z-report/close")
        self.assertEqual((res.data["total_tmt"], res.data["receipts_count"]), (25599.5, 5))
        z = self.do(self.cashier, "get", "/cashier/z-report").data
        self.assertTrue(z["kpi"]["is_closed"])
        self.assertEqual((z["archive"][0]["totalTmt"], z["kpi"]["total_today_tmt"]), (25599.5, 25599.5))
        self.assertEqual(self.do(self.cashier, "post", "/cashier/z-report/close").status_code, 400)
        self.paid()
        self.assertEqual(self.do(self.cashier, "get", "/cashier/dashboard").data["kpi"]["cash_tmt"], 8500)

    def test_each_cashier_has_their_own_shift(self):
        self.paid()
        self.paid(cashier=self.cashier2)
        self.do(self.cashier, "post", "/cashier/z-report/close")
        self.assertEqual(ZReport.objects.get().receipts_count, 1)
        data = self.do(self.cashier2, "get", "/cashier/dashboard").data
        self.assertEqual(data["kpi"]["cash_tmt"], 8500)
        self.assertEqual(len(self.do(self.cashier2, "get", "/cashier/transactions").data), 1)
        self.assertEqual(len(self.do(self.boss, "get", "/cashier/transactions").data), 2)
        self.assertEqual(self.do(self.cashier2, "get", "/cashier/z-report").data["archive"], [])

    def test_manual_payment_needs_a_real_amount(self):
        for amount in (0, -5, "abc"):
            body = {"productName": "X", "amountTmt": amount, "paymentMethod": "Nagt"}
            self.assertEqual(
                self.do(self.cashier, "post", "/cashier/payments/manual", body).status_code, 400
            )


class WarehouseTests(OrderBase):
    def test_dashboard_and_yesterdays_orders(self):
        order = self.loaded()
        self.paid()
        data = self.do(self.keeper, "get", "/warehouse/dashboard").data
        self.assertEqual(data["kpi"]["totalStockCount"], 4)  # 6 in Tiger, 2 sold in the app
        self.assertEqual((data["kpi"]["pendingLoadingCount"], data["kpi"]["todayOutCount"]), (1, 1))
        self.assertEqual([i["sku"] for i in data["lowStockItems"]], ["C1"])
        Order.objects.filter(pk=order.pk).update(loaded_at=timezone.now() - timedelta(days=1))
        orders = self.do(self.keeper, "get", "/warehouse/loading").data
        self.assertEqual((orders["tabCounts"]["all"], orders["kpi"]["loadedToday"]), (1, 0))
        # An order loaded yesterday but not delivered still belongs on the driver's list
        self.assertEqual(len(self.do(self.driver, "get", "/delivery/orders").data), 1)


class TigerQueueTests(OrderBase):
    def test_operator_enters_a_paid_sale(self):
        self.order()
        paid = self.paid()
        data = self.do(self.operator, "get", "/crm/tiger-queue/").data
        self.assertEqual([r["code"] for r in data["results"]], [paid.code])
        path = f"/crm/tiger-queue/{paid.pk}/entered/"
        self.assertEqual(self.do(self.operator, "post", path, {}).status_code, 400)
        self.assertEqual(self.do(self.operator, "post", path, {"fiche_no": "F1"}).status_code, 200)
        self.assertEqual(self.do(self.operator, "post", path, {"fiche_no": "F2"}).status_code, 409)
        self.assertEqual(self.do(self.operator, "get", "/crm/tiger-queue/").data["count"], 0)
        # Tiger now counts it, so the app stops holding the piece back (one unpaid sale is left)
        self.assertEqual(self.do(self.seller, "get", "/inventory/S1").data["stock"], 4)
        kpi = self.do(self.cashier, "get", "/cashier/dashboard").data
        self.assertEqual(kpi["kpi"]["tiger_sync_percent"], 100)
        self.assertTrue(kpi["recent_transactions"][0]["logoTigerSynced"])

    def test_only_the_operator(self):
        for user in (self.seller, self.cashier, self.keeper, self.driver):
            self.assertEqual(self.do(user, "get", "/crm/tiger-queue/").status_code, 403)


class PanelAccessTests(OrderBase):
    PANELS = {
        "seller": ("/seller/dashboard", "/seller/sales"),
        "cashier": ("/cashier/dashboard", "/cashier/pending-payments", "/cashier/transactions",
                    "/cashier/x-report", "/cashier/z-report"),
        "keeper": ("/warehouse/dashboard", "/warehouse/loading"),
        "driver": ("/delivery/dashboard", "/delivery/orders"),
    }

    def test_every_panel_is_closed_to_the_others(self):
        people = {k: getattr(self, k) for k in self.PANELS}
        for owner, paths in self.PANELS.items():
            for path in paths:
                for name, user in people.items():
                    expected = 200 if name == owner else 403
                    self.assertEqual(self.do(user, "get", path).status_code, expected, (name, path))
                self.assertEqual(self.do(self.boss, "get", path).status_code, 200, path)
                self.assertEqual(self.do(None, "get", path).status_code, 401, path)

    def test_nobody_acts_in_another_panel(self):
        order = self.order()
        accept = f"/cashier/payments/{order.pk}/accept"
        for user in (self.seller, self.keeper, self.driver):
            self.assertEqual(self.do(user, "post", accept).status_code, 403)
        self.assertEqual(self.sell(seller=self.cashier).status_code, 403)
        self.do(self.cashier, "post", accept)
        for user in (self.seller, self.cashier, self.driver):
            res = self.do(user, "post", f"/warehouse/loading/{order.pk}/dispatch")
            self.assertEqual(res.status_code, 403)

    def test_switches_close_each_panel(self):
        for role, switch, user, path in (
            (Roles.SATYJY, "salesOrders", self.seller, "/seller/sales"),
            (Roles.SATYJY, "warehouseStock", self.seller, "/inventory"),
            (Roles.KASSIR, "cashRegister", self.cashier, "/cashier/dashboard"),
            (Roles.SKLADCY, "warehouseStock", self.keeper, "/warehouse/loading"),
        ):
            obj = Role.objects.get(name=role)
            Role.objects.filter(pk=obj.pk).update(access={**obj.access, switch: False})
            self.assertEqual(self.do(user, "get", path).status_code, 403, switch)
            Role.objects.filter(pk=obj.pk).update(access=obj.access)
        obj = Role.objects.get(name=Roles.KASSIR)
        order = self.order()
        Role.objects.filter(pk=obj.pk).update(access={**obj.access, "createEdit": False})
        self.assertEqual(self.do(self.cashier, "get", "/cashier/dashboard").status_code, 200)
        self.assertEqual(
            self.do(self.cashier, "post", f"/cashier/payments/{order.pk}/accept").status_code, 403
        )
        self.assertEqual(Order.objects.get().status, OrderStatus.PENDING_PAYMENT)
