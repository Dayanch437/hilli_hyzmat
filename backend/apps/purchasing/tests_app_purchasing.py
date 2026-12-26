"""Saýlan app: purchasing, from a request to paid and received goods."""

import tempfile
from decimal import Decimal
from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase, override_settings

from chat.models import Message
from crm.models import FinanceEntry, Order, StockMovement
from crm.tests_app_orders import SOFA, OrderBase
from hr.models import Task
from purchasing.models import PurchaseOrder, PurchaseRequest, PurchaseSettings, first_number
from tiger.client import TigerConnectionError
from users.enums import Roles
from users.models import Role
from users.tests_app_api import API, make_staff

PRODUCT = "api.v1.app.purchasing.get_product"


class PurchasingBase(OrderBase):
    def setUp(self):
        super().setUp()
        self.buyer = make_staff("guwanc_m", Roles.SATYN_ALMA, first_name="Guwanç", last_name="Mämmedow")
        self.director = make_staff("aman", Roles.KOMMERSIAL_DIREKTOR, first_name="Aman", last_name="D.")
        self.accountant = make_staff("maral", Roles.BASH_BUGALTER, first_name="Maral", last_name="O")
        for target in (PRODUCT, "api.v1.app.stock.get_product"):
            patcher = patch(target, side_effect={"S1": SOFA}.get)
            patcher.start()
            self.addCleanup(patcher.stop)

    def get(self, path, user=None, code=200):
        res = self.do(user or self.buyer, "get", path if path.startswith("/") else f"/procurement/{path}")
        self.assertEqual(res.status_code, code, res.data)
        return res.data

    def send(self, method, path, data=None, user=None, code=200):
        path = path if path.startswith("/") else f"/procurement/{path}"
        res = self.do(user or self.buyer, method, path, data or {})
        self.assertEqual(res.status_code, code, res.data)
        return res.data

    def order(self, total=10000, supplier="MDF HJ", **data) -> str:
        return self.send("post", "orders", {"requestCode": "", "materialName": "MDF 18mm", "supplierName": supplier,
                                            "quantityText": "100 list", "totalPriceTmt": total, **data}, code=201)["order"]["id"]

    def decide(self, who, pk, decision, reason=None, user=None, code=200):
        body = {"decision": decision, **({"reason": reason} if reason else {})}
        user = user or {"boss": self.boss, "commercial": self.director}[who]
        return self.send("post", f"/{who}/purchase-orders/{pk}/decision", body, user, code)

    def approved(self, total=10000) -> str:
        pk = self.order(total)
        self.send("post", f"orders/{pk}/submit-approval")
        self.decide("boss", pk, "approve")
        self.decide("commercial", pk, "accept")
        Message.objects.all().delete()
        return pk

    def bill(self, pk, amount, method="Pul geçirim", code=201):
        return self.send("post", "payments/upload", {"poCode": f"#{pk}", "supplierName": "MDF HJ", "amountTmt": amount,
                                                     "paymentMethod": method, "fileName": "hf.pdf"}, code=code)

    def act(self, pk, text="100 list", user=None, code=201):
        return self.send("post", "receiving", {"poCode": f"#{pk}", "supplierName": "", "productShort": "MDF", "receivedQtyText": text,
                                               "warehouseShortLabel": "Baş Sklad"}, user, code)

    def supplier(self, name, price=None, product="MDF 18mm", code=201):
        return self.send("post", "suppliers", {"name": name, "categoryTab": "mdf", "city": "Aşgabat", "contactPerson": "", "contactPhone": "+993 65 ",
                                               "primaryProductName": product, "unitPriceTmt": price, "unitLabel": "list", "deliverySla": "2 gün", "paymentTerms": ""}, code=code)


class AccessTests(PurchasingBase):
    pages = ("dashboard", "orders", "requests", "suppliers", "payments", "receiving", "settings", "profile")

    def test_role_and_pages(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.login("guwanc_m").data["user"]["role"], "UPJUNCILIK")
        for page in self.pages:
            self.get(page), self.get(page, self.boss)
            for user in (self.seller, self.cashier, self.driver, self.accountant):
                self.get(page, user, code=403)
        # The warehouse only asks for goods and takes them over
        for page in self.pages:
            self.get(page, self.keeper, code=200 if page in ("requests", "receiving") else 403)
        self.send("post", "orders", {}, self.keeper, 403)

    def test_only_baslyk_decides_and_only_the_accountant_pays(self):
        pk = self.order(60000)
        self.send("post", f"orders/{pk}/submit-approval")
        for user in (self.buyer, self.accountant, self.keeper, self.director):
            self.get("/boss/purchases", user, code=403)
            self.get("/boss/purchase-orders", user, code=403)
            self.decide("boss", pk, "approve", user=user, code=403)
        self.decide("boss", pk, "approve")
        for user in (self.buyer, self.accountant, self.keeper):
            self.get("/commercial/purchase-orders", user, code=403)
            self.decide("commercial", pk, "accept", user=user, code=403)
        bill = self.bill(self.approved(), 10000)["payment"]["id"]
        self.send("post", f"/accountant/purchase-payments/{bill}/pay", code=403)
        Role.objects.filter(name=Roles.BASH_BUGALTER).update(access={"createEdit": True})
        self.send("post", f"/accountant/purchase-payments/{bill}/pay", user=self.accountant, code=403)

    def test_only_baslyk_changes_the_limit(self):
        form = self.get("settings")["settings"]
        self.assertEqual(form["maxOrderLimitTmt"], 50000)
        got = self.send("patch", "settings", {**form, "minQuotesRequired": 2, "autoGeneratePoPdf": True})["settings"]
        self.assertEqual((got["minQuotesRequired"], got["autoGeneratePoPdf"]), (2, False))
        self.send("patch", "settings", {**form, "maxOrderLimitTmt": 100000}, code=403)
        self.assertEqual(PurchaseSettings.current().max_order_limit, 50000)
        self.send("patch", "settings", {**form, "maxOrderLimitTmt": 5000}, self.boss)
        self.assertEqual(PurchaseSettings.current().max_order_limit, 5000)


class OrderTests(PurchasingBase):
    def stage(self, pk):
        row = next(o for o in self.get("orders")["orders"] if o["id"] == pk)
        return row.get("approvalStage"), row["status"]

    def test_every_order_needs_baslyk_and_then_the_director(self):
        pk = self.order(1)  # even the smallest one
        self.assertEqual(self.stage(pk), (None, "Baha barlagda"))
        self.decide("boss", pk, "approve", code=409)
        self.send("post", f"orders/{pk}/submit-approval")
        self.assertIn(pk, Message.objects.get().text)
        self.assertEqual(self.send("post", f"orders/{pk}/submit-approval", code=409)["code"], "order_state")
        self.bill(pk, 100, code=409)
        self.act(pk, code=409)
        self.assertEqual(self.get("/commercial/purchase-orders", self.director), {"pendingCount": 0, "items": []})
        self.decide("commercial", pk, "accept", code=409)
        page = self.get("/boss/purchase-orders", self.boss)
        self.assertEqual((page["pendingCount"], page["items"][0]["id"], page["items"][0]["stage"]), (1, pk, "boss_pending"))

        self.decide("boss", pk, "approve")
        self.assertEqual(self.decide("boss", pk, "approve", code=409)["code"], "order_state")
        self.assertEqual(self.stage(pk), ("commercial_pending", "Tassyklandy"))
        self.bill(pk, 1, code=409)
        self.assertEqual(self.get("/commercial/purchase-orders", self.director)["pendingCount"], 1)
        self.assertEqual(self.do(self.director, "get", "/notifications").data["items"][0]["title"], f"Satyn alyş sargydy #{pk}")
        self.decide("commercial", pk, "accept")
        self.assertEqual(self.stage(pk), ("accepted", "Ýolda"))
        self.assertEqual(self.get("orders?status=in_transit")["orders"][0]["approvalStatusLabel"], "Tassyklady: Aman D.")
        self.bill(pk, 1)

    def test_a_refusal_needs_a_reason_and_the_order_starts_again(self):
        pk = self.order(60000)
        self.send("post", f"orders/{pk}/submit-approval")
        self.send("post", f"orders/{pk}/quotes", {"supplierName": "B", "totalPriceTmt": 1}, code=409)
        for wrong in (("reject", None), ("reject", "  "), ("accept", None), ("x", "y")):
            self.decide("boss", pk, *wrong, code=400)
        self.decide("boss", pk, "reject", "Gymmat")
        self.assertIn("Gymmat", Task.objects.get().description)
        self.assertEqual(self.stage(pk), ("boss_rejected", "Baha barlagda"))
        self.send("post", f"orders/{pk}/quotes", {"supplierName": "Balkan", "totalPriceTmt": 45000}, code=201)
        quotes = self.get("orders")["orders"][0]["quotes"]
        self.assertEqual([(q["supplierName"], q["diffFromBestTmt"], q["isRecommended"]) for q in quotes], [("Balkan", 0, False), ("MDF HJ", 15000, True)])
        got = self.send("patch", f"orders/{pk}/quotes", {"recommendedQuoteId": quotes[0]["id"]})["order"]
        self.assertEqual((got["supplierName"], got["totalPriceTmt"], got["quotes"][0]["unitPriceTmt"]), ("Balkan", 45000, 450))

        self.send("post", f"orders/{pk}/submit-approval")
        self.assertEqual(self.get("orders")["orders"][0]["approvalNote"], "")
        self.decide("boss", pk, "approve")
        self.decide("commercial", pk, "return", code=400)
        self.decide("commercial", pk, "return", "Möçberi az")
        self.assertEqual(self.stage(pk)[0], "commercial_returned")
        self.assertEqual(self.get("/commercial/purchase-orders", self.director)["items"][0]["note"], "Möçberi az")

        # After the director returns it, Baslyk decides again
        self.send("post", f"orders/{pk}/submit-approval")
        self.assertEqual(self.stage(pk)[0], "boss_pending")
        self.decide("commercial", pk, "accept", code=409)
        self.decide("boss", pk, "approve")
        self.decide("commercial", pk, "accept", user=self.boss)  # there may be no director
        self.assertEqual(self.get("orders")["kpi"]["savingsTmt"], 15000)

    def test_quote_of_another_order_and_bad_ids(self):
        one, two = self.order(), self.order()
        other = self.get("orders")["orders"][0]["quotes"][0]["id"]
        self.send("patch", f"orders/{one}/quotes", {"recommendedQuoteId": other}, code=404)
        for wrong in ("PO-2026-999", "x", "TL-2026-1"):
            self.send("post", f"orders/{wrong}/submit-approval", code=404)
        self.send("post", f"orders/%23{two}/submit-approval")

    def test_no_message_leaves_for_suppliers(self):
        pk = self.order()
        for path in (f"orders/{pk}/send-whatsapp", "rfq", "rfq/broadcast"):
            self.assertEqual(self.send("post", path, code=409)["code"], "not_available")


class RequestTests(PurchasingBase):
    def ask(self, user=None, **data):
        return self.send("post", "requests", {"productName": "MDF", "skuCode": "SKU-", "category": "", "requestedQtyText": "60 list", "urgency": "Gyssagly",
                                              "estimatedCostTmt": 24000, "warehouseNote": "", **data}, user or self.keeper, 201)["request"]

    def test_from_request_to_order(self):
        self.supplier("Gymmat HJ", 500), self.supplier("Arzan HJ", 400)
        row = self.ask(skuCode="mdf-18mm")
        self.assertEqual((row["currentStockDetail"], row["isConverted"]), ("Logo Tiger-da ýok", False))
        self.assertEqual(self.ask(skuCode="S1")["currentStockDetail"], "5 SANY (soralan wagty)")
        made = self.send("post", f"requests/{row['id']}/convert-to-po", code=201)
        self.send("post", f"requests/{row['id']}/convert-to-po", code=409)
        order = self.get("orders")["orders"][0]
        self.assertEqual((order["id"], order["supplierName"], order["totalPriceTmt"], order["requestCode"]), (made["orderId"], "Arzan HJ", 24000, row["requestCode"]))
        self.assertIn("Skladçy", order["requestedBy"])

    def test_without_a_supplier_the_order_cannot_be_sent(self):
        pk = self.send("post", f"requests/{self.ask()['id']}/convert-to-po", code=201)["orderId"]
        self.send("post", f"orders/{pk}/submit-approval", code=409)
        self.send("post", f"orders/{pk}/quotes", {"supplierName": "Balkan", "totalPriceTmt": 100}, code=201)
        self.send("post", f"orders/{pk}/submit-approval")

    def test_merge_takes_only_new_urgent_ones(self):
        self.ask(), self.ask(productName="Ýelim"), self.ask(urgency="Adaty")
        got = self.send("post", "requests/merge-urgent", {"supplierName": "MDF HJ"}, code=201)
        self.assertEqual(got["mergedCount"], 2)
        self.assertEqual(self.get("orders")["orders"][0]["totalPriceTmt"], 48000)
        self.send("post", "requests/merge-urgent", {"supplierName": "MDF HJ"}, code=409)
        self.assertEqual(self.get("requests")["tabCounts"], {"all": 3, "urgent": 2, "new": 1, "converted": 2})

    def test_an_order_made_from_a_request_code_closes_it(self):
        row = self.ask()
        self.order(requestCode=f"Sklad {row['requestCode']}")
        self.assertTrue(self.get("requests")["requests"][0]["isConverted"])

    def test_warehouse_supplier_order_becomes_requests(self):
        self.do(self.keeper, "post", "/warehouse/supplier-order", {"itemIds": ["S1", "X9"], "note": "Gerek"})
        self.assertEqual(set(PurchaseRequest.objects.values_list("product", "sku")), {("DIWAN LOFT", "S1"), ("X9", "X9")})
        self.do(self.keeper, "post", "/warehouse/supplier-order", {"note": "Diňe bellik"})
        self.assertEqual(self.get("dashboard")["kpi"]["requestsCount"], 3)

    def test_tiger_down_does_not_stop_a_request(self):
        with patch(PRODUCT, side_effect=TigerConnectionError("x")):
            self.assertEqual(self.ask(skuCode="S1")["currentStockDetail"], "Logo Tiger-da ýok")


class SupplierTests(PurchasingBase):
    def test_prices(self):
        self.supplier("Arzan HJ", 400), self.supplier("Gymmat HJ", "450.5"), self.supplier("Bahasyz", 0)
        self.supplier("arzan hj", 1, code=400)
        rows = {s["name"]: s for s in self.get("suppliers")["suppliers"]}
        self.assertEqual((rows["Arzan HJ"]["statusLabel"], rows["Gymmat HJ"]["statusLabel"], rows["Bahasyz"]["statusLabel"]), ("Aktiw", "Baha ýokary", "Aktiw"))
        self.assertEqual((rows["Arzan HJ"]["primarySku"], rows["Arzan HJ"]["contactPhone"]), ("MDF-18MM", ""))
        table = self.get("suppliers/price-compare?sku=mdf-18mm")["rows"]
        self.assertEqual([(r["supplierName"], r["diffText"]) for r in table], [("Arzan HJ", "Iň arzan"), ("Gymmat HJ", "+50.5 TMT")])
        self.assertEqual(self.get("suppliers/price-compare?sku=NOPE")["rows"], [])
        self.send("patch", f"suppliers/{rows['Gymmat HJ']['id']}", {"unitPriceTmt": 390})
        self.assertEqual(self.get("suppliers/price-compare?sku=MDF-18MM")["rows"][0]["supplierName"], "Gymmat HJ")
        self.send("patch", f"suppliers/{rows['Bahasyz']['id']}", {"name": "ARZAN HJ"}, code=400)
        self.assertEqual(len(self.get("suppliers?search=gymmat")["suppliers"]), 1)


class PaymentTests(PurchasingBase):
    def pay(self, pk, code=200):
        return self.send("post", f"/accountant/purchase-payments/{pk}/pay", {"accountLabel": "Kassa 1"}, self.accountant, code)

    def test_invoice_within_the_order_goes_to_the_accountant(self):
        pk = self.approved(10000)
        half = self.bill(pk, 10000, "50% Awans")["payment"]
        self.assertEqual((half["approvalStage"], half["payableTmt"]), ("accountant", 5000))
        self.assertEqual(self.get("payments")["quickUploadPoOptions"][0]["amountTmt"], 5000)
        self.send("post", f"payments/{half['id']}/remind-approvers")
        self.assertIn(self.accountant, Message.objects.get().chat.participants.all())
        self.assertEqual(len(self.get("/accountant/purchase-payments", self.accountant)), 1)
        self.pay(half["id"])
        self.pay(half["id"], 409)
        entry = FinanceEntry.objects.get()
        self.assertEqual((entry.amount, entry.kind, entry.counterparty, entry.account), (Decimal("5000.00"), "expense", "MDF HJ", "Kassa 1"))
        self.assertEqual(self.bill(pk, 5000)["payment"]["approvalStage"], "accountant")
        self.assertEqual(self.get("payments")["quickUploadPoOptions"], [])
        self.assertEqual(self.get("payments")["kpi"]["totalPaidTmt"], 5000)
        self.send("post", f"payments/{half['id']}/remind-approvers", code=409)

    def test_invoice_above_the_order_needs_baslyk(self):
        pk = self.approved(10000)
        over = self.bill(pk, 10001)["payment"]
        self.assertEqual(over["approvalStage"], "boss")
        self.pay(over["id"], 409)
        self.send("post", f"/boss/purchase-payments/{over['id']}/reject", {"note": "Köp"}, self.boss)
        self.assertEqual(self.bill(pk, 10000)["payment"]["approvalStage"], "accountant")  # a refused one does not count
        second = self.bill(pk, 1)["payment"]
        self.assertEqual(second["approvalStage"], "boss")
        self.send("post", f"/boss/purchase-payments/{second['id']}/approve", user=self.boss)
        self.pay(second["id"])

    def test_real_file_is_private(self):
        pk = self.approved()
        with tempfile.TemporaryDirectory() as folder, override_settings(PRIVATE_MEDIA_ROOT=folder):
            self.client.force_authenticate(self.buyer)
            body = {"poCode": pk, "amountTmt": 100}
            bad = self.client.post(f"{API}/procurement/payments/upload", {**body, "file": SimpleUploadedFile("a.pdf", b"MZ")}, format="multipart")
            self.assertEqual(bad.status_code, 400)
            res = self.client.post(f"{API}/procurement/payments/upload", {**body, "file": SimpleUploadedFile("a.pdf", b"%PDF-1 x")}, format="multipart")
            url = res.data["payment"]["attachmentUrl"]
            for user, code in ((self.buyer, 200), (self.accountant, 200), (self.boss, 200), (self.seller, 403), (self.keeper, 403)):
                self.assertEqual(self.do(user, "get", url).status_code, code)


class ReceivingTests(PurchasingBase):
    def test_goods_reach_the_operator_once(self):
        pk = self.approved()
        act = self.act(pk, "1 058,5 list (2 kem)")["item"]
        self.send("post", f"receiving/{act['id']}/discrepancy-act", {"shortageQtyText": "2 list", "reasonType": "Kem geldi", "notes": ""}, code=201)
        self.send("post", f"receiving/{act['id']}/confirm-handover", user=self.keeper)
        self.send("post", f"receiving/{act['id']}/confirm-handover", user=self.keeper, code=409)
        self.send("post", f"receiving/{act['id']}/discrepancy-act", {"shortageQtyText": "2", "reasonType": "Kem geldi"}, code=409)
        move = StockMovement.objects.get()
        self.assertEqual((move.quantity, move.is_inbound, move.source, move.waybill_no), (Decimal("1058.50"), True, "MDF HJ", act["id"]))
        self.assertEqual(self.do(self.operator, "get", "/crm/tiger-queue/movements/").data["count"], 1)
        self.assertEqual(self.get("orders")["orders"][0]["status"], "✓ Sklada geldi")
        item = self.get("receiving?status=discrepancy")["items"][0]
        self.assertEqual((item["handoverConfirmed"], item["warehouseKeeperName"]), (True, "Myrat"))
        self.act(pk, "10 list")  # the rest may come later
        self.act(pk, "birnäçe", code=400)
        self.assertEqual(PurchaseOrder.objects.get().status, "arrived")


class OtherTests(PurchasingBase):
    def test_chat_profile_and_password(self):
        body = {"recipientName": "Maral O.", "contextRef": "#HF-1", "message": "Salam"}
        self.send("post", "chat/send", body, code=201)
        self.assertEqual(Message.objects.get().text, "#HF-1: Salam")
        self.send("post", "chat/send", {**body, "recipientName": "Myrat B."}, code=400)
        data = self.send("patch", "profile", {"fullName": "Guwanç M", "workSchedule": "08-18", "sessions": []})["profile"]
        self.assertEqual((data["fullName"], data["workSchedule"]), ("Guwanç M", "08-18"))
        self.assertIn("50000 TMT", data["rbacRestricted"])
        self.send("post", "profile/password", {"currentPassword": "x", "newPassword": "y"}, code=400)

    def test_sale_address_reaches_the_driver(self):
        """The app sends the address twice: alone and in front of the note."""
        for sent, address, note in ((("30 mkr, jaý 12", "30 mkr, jaý 12 • 3-nji gat"), "30 mkr, jaý 12", "3-nji gat"),
                                    (("30 mkr", "30 mkr"), "30 mkr", ""), ((None, "Köne programma"), "Köne programma", "")):
            body = {"customer_name": "G", "phone": "65112233", "item_id": "S1", "quantity": 1, "payment_method": "cash", "note": sent[1]}
            res = self.do(self.seller, "post", "/seller/sales", {**body, "address": sent[0]} if sent[0] else body)
            self.assertEqual(res.status_code, 201, res.data)
            order = Order.objects.get(pk=res.data["sale"]["id"])
            self.do(self.cashier, "post", f"/cashier/payments/{order.pk}/accept")
            row = next(o for o in self.do(self.keeper, "get", "/warehouse/loading").data["orders"] if o["id"] == str(order.pk))
            self.assertEqual((row["address"], row["customerNote"]), (address, note))
            self.do(self.keeper, "post", f"/warehouse/loading/{order.pk}/dispatch")
            row = next(o for o in self.do(self.driver, "get", "/delivery/orders").data if o["id"] == str(order.pk))
            self.assertEqual((row["address"], row["customerNote"]), (address, note))


class NumberTests(SimpleTestCase):
    def test_first_number(self):
        for text, number in (("120 list", "120"), ("58 guty (2 kem)", "58"), ("1 250,5 metr", "1250.5"), ("12.5 m", "12.5"), ("iki", None), ("", None), ("10 20", "10")):
            self.assertEqual(first_number(text), number and Decimal(number), text)
