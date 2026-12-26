"""Saýlan app step 6: imports, from the factory order to Baslyk's retail price."""

import io
import json
import tempfile
from decimal import Decimal
from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase, override_settings
from openpyxl import Workbook

from chat.models import Message
from crm.models import FinanceEntry, PriceChange
from crm.tests_app_orders import SOFA, OrderBase
from hr.models import Task
from logistics.files import BadFile, read_products
from logistics.models import ImportSettings, Shipment
from tiger.client import TigerConnectionError
from users.enums import Roles
from users.models import Role
from users.tests_app_api import API, make_staff

MODULE = "api.v1.app.logistics."


def sheet(*rows) -> bytes:
    book, out = Workbook(), io.BytesIO()
    for row in rows:
        book.active.append(row)
    book.save(out)
    return out.getvalue()


def line(sku, invoice, loaded, price, name=""):
    return {"sku": sku, "productName": name or f"Haryt {sku}", "invoiceQty": invoice,
            "packingListQty": loaded, "unitPriceUsd": price}


class LogisticsBase(OrderBase):
    def setUp(self):
        super().setUp()
        self.manager = make_staff("begenc", Roles.LOGISTIKACY, first_name="Begenç")
        ImportSettings.objects.create(pk=1, exchange_rate="19.5")
        patcher = patch(MODULE + "get_product", side_effect={"S1": SOFA}.get)
        patcher.start()
        self.addCleanup(patcher.stop)

    def get(self, path, user=None, code=200):
        res = self.do(user or self.manager, "get", path if path.startswith("/") else f"/logistics/{path}")
        self.assertEqual(res.status_code, code, res.data)
        return res.data

    def send(self, method, path, data=None, user=None, code=200):
        path = path if path.startswith("/") else f"/logistics/{path}"
        res = self.do(user or self.manager, method, path, data or {})
        self.assertEqual(res.status_code, code, res.data)
        return res.data

    def batch(self, number="INV-1", qty=10, usd=1000, costs=200, **extra) -> str:
        return self.send("post", "batches", {
            "invoiceNo": number, "containerNo": "TIR 1", "country": "Türkiýe", "factoryName": "Istikbal Mebel",
            "transportMode": "TIR", "invoiceQty": qty, "invoiceTotalUsd": usd, "customsLogisticsUsd": costs,
            **extra}, code=201)["batch"]["id"]

    def lines(self, pk, *lines):
        return self.send("post", "invoices/upload", {"batchId": pk, "parsedLineItems": list(lines)})["batch"]

    def finalized(self, *lines, **extra) -> str:
        pk = self.batch(**extra)
        self.lines(pk, *(lines or (line("S1", 4, 4, 100), line("N1", 6, 6, 100))))
        self.send("post", f"reconciliation/{pk}/finalize", {"useActualQtyBase": True})
        return pk

    def submitted(self, *lines, **extra) -> str:
        pk = self.finalized(*lines, **extra)
        self.send("post", f"valuations/{pk}/submit-to-boss", {"note": "Barlaň"})
        return pk

    def costs(self, pk):
        page = self.get(f"valuations/{pk}")
        self.assertEqual(page["batch"]["id"], pk)
        return {i["sku"]: (i["qty"], i["customsUnitUsd"], i["landedUnitTmt"]) for i in page["items"]}


class AccessTests(LogisticsBase):
    pages = ("dashboard", "orders", "invoices", "reconciliation/x", "valuations/x", "customs", "settings", "profile")

    def test_only_logistics_and_baslyk_even_with_no_data(self):
        for page in self.pages:
            self.get(page), self.get(page, self.boss)
            for user in (self.seller, self.cashier, self.keeper, self.driver):
                self.get(page, user, code=403)
        self.assertEqual(self.get("reconciliation/INV-CN-114")["batch"]["id"], "")

    def test_logistics_never_sets_retail_prices(self):
        pk = self.submitted()
        self.get("/boss/valuations", code=403)
        for action, body in (("approve", {"prices": [{"sku": "S1", "priceTmt": 1}]}), ("return", {"note": "x"})):
            self.send("post", f"/boss/valuations/{pk}/{action}", body, code=403)
        self.send("patch", "/commercial/pricing/S1", {"salePriceTmt": 1}, code=403)

    def test_create_edit_switch(self):
        pk = self.batch()
        role = Role.objects.get(name=Roles.LOGISTIKACY)
        role.access = {**role.access, "createEdit": False}
        role.save()
        self.get("dashboard")
        self.send("post", f"reconciliation/{pk}/finalize", code=403)


class PipelineTests(LogisticsBase):
    def test_from_order_to_retail_price(self):
        order = self.send("post", "orders", {"supplierName": "Istikbal Mebel", "country": "Türkiýe", "qty": 10,
                                             "transportType": "TIR (Ýerüsti)", "etaShort": "24 Ýanwar"}, code=201)["order"]
        self.assertEqual((order["stage"], order["totalUsd"], order["statusKey"]), (1, 0, "in_production"))
        pk = self.batch(orderId=order["id"])
        self.assertEqual((pk, Shipment.objects.count()), (order["id"], 1))
        self.send("post", "batches", {"invoiceNo": "#INV-1", "country": "a", "factoryName": "b", "invoiceQty": 1,
                                      "invoiceTotalUsd": 1}, code=400)  # the same invoice twice
        self.send("patch", f"orders/{pk}/stage", {"stage": 3})
        self.assertEqual(self.get("dashboard")["kpi"]["pendingReconciliationCount"], 1)
        self.send("post", f"reconciliation/{pk}/finalize", code=409)  # nothing counted
        got = self.lines(pk, line("S1", 4, 4, 100), line("N1", 6, 6, 100))
        self.assertEqual((got["reconciliationKind"], got["landedTotalUsd"]), ("match", 1200))
        self.send("post", f"valuations/{pk}/submit-to-boss", code=409)
        self.send("post", f"reconciliation/{pk}/finalize")
        self.send("post", f"valuations/{pk}/remind-boss", code=409)
        self.send("post", f"valuations/{pk}/submit-to-boss", {"note": "Barlaň"})
        self.send("post", f"batches/{pk}/submit-valuation", code=409)
        self.assertIn("Barlaň", Message.objects.get().text)
        self.send("post", f"valuations/{pk}/remind-boss")
        self.assertEqual(Message.objects.count(), 2)

        page = self.get("/boss/valuations", self.boss)
        waiting = page["batches"][0]
        self.assertEqual((page["pendingCount"], waiting["batch"]["landedTotalUsd"], waiting["items"][0]["landedUnitTmt"]), (1, 1200, 2340))
        path = f"/boss/valuations/{pk}/approve"
        for wrong in ([("S1", 1)], [("S1", 1), ("X", 1)], [("S1", 1), ("S1", 1), ("N1", 1)], [("S1", 1), ("N1", 0)]):
            self.send("post", path, {"prices": [{"sku": s, "priceTmt": p} for s, p in wrong]}, self.boss, 400)
        prices = {"items": [{"sku": "S1", "bossPriceTmt": 8500}, {"sku": "N1", "bossPriceTmt": 5000}]}
        self.send("post", path, prices, self.boss)
        self.send("post", path, prices, self.boss, 409)
        page = self.get("/boss/valuations", self.boss)
        self.assertEqual((page["pendingCount"], page["batches"][0]["batch"]["id"]), (0, pk))

        change = PriceChange.objects.get()  # S1 already costs 8500 in Tiger
        self.assertEqual((change.item_code, change.new_price, change.status), ("N1", 5000, "approved"))
        items = {i["sku"]: i for i in self.get(f"valuations/{pk}")["items"]}
        self.assertEqual((items["N1"]["bossPriceTmt"], items["N1"]["syncedToLogoTiger"], items["S1"]["syncedToLogoTiger"]), (5000, False, True))
        self.do(self.operator, "post", f"/crm/tiger-queue/prices/{change.pk}/entered/", {"fiche_no": "1"})
        self.assertTrue(all(i["syncedToLogoTiger"] for i in self.get(f"valuations/{pk}")["items"]))
        task = Task.objects.get()
        self.assertEqual([p.pk for p in task.assigned_to.all()], [self.keeper.pk])
        self.assertIn("(N1): 6 sany", task.description)
        self.send("post", f"batches/{pk}/notify-warehouse", code=409)
        self.assertEqual(self.get("dashboard")["batches"][0]["status"], "Bahalandyryldy ✓")

    def test_shortage_needs_an_act_and_every_line_confirmed(self):
        pk = self.batch(costs=160)
        self.lines(pk, line("A/1", 6, 4, 100), line("B", 4, 4, 100))
        row = self.get("dashboard")["batches"][0]
        self.assertEqual((row["status"], row["shortageDiffQty"], row["shortageDiffUsd"], row["landedTotalUsd"]), ("Tapawut bar", -2, -200, 960))
        finalize = f"reconciliation/{pk}/finalize"
        self.send("post", finalize, code=409)
        self.send("post", f"reconciliation/{pk}/discrepancy-act")
        self.send("post", finalize, code=409)
        self.send("patch", f"reconciliation/{pk}/items/A%2F1", {"resolution": "Kredit nota", "actConfirmed": True})
        self.send("post", finalize, {"useActualQtyBase": True})
        self.assertEqual(self.costs(pk), {"A/1": (4, 20, 2340), "B": (4, 20, 2340)})
        self.send("post", "invoices/upload", {"batchId": pk, "actualLoadedQty": 1}, code=409)
        self.send("patch", f"reconciliation/{pk}/items/B", {"actualLoadedQty": 1}, code=409)

    def test_equal_totals_can_hide_a_difference(self):
        pk = self.batch()
        got = self.lines(pk, line("A", 6, 4, 100), line("B", 4, 6, 100))
        self.assertEqual((got["reconciliationKind"], got["shortageDiffQty"]), ("shortage", 0))
        self.send("post", f"reconciliation/{pk}/discrepancy-act")
        self.send("patch", f"reconciliation/{pk}/items/A", {"actualLoadedQty": 5})
        self.assertFalse(self.get(f"reconciliation/{pk}")["discrepancyActGenerated"])  # a new count, a new act

    def test_only_a_total_is_enough_to_count_but_not_to_price(self):
        pk = self.batch(qty=10, usd=1000)
        got = self.send("post", "invoices/upload", {"batchId": pk, "packingListFileName": "a.xlsx", "actualLoadedQty": 9})["batch"]
        self.assertEqual((got["shortageDiffQty"], got["shortageDiffUsd"]), (-1, -100))
        self.assertEqual(self.get("invoices")["items"][0]["parsedLineItems"], [])
        self.send("post", "invoices/upload", {"batchId": pk, "actualLoadedQty": 10})
        self.send("post", f"reconciliation/{pk}/finalize")
        self.assertIn("sanaw", str(self.send("post", f"valuations/{pk}/submit-to-boss", code=409)["detail"]))

    def test_baslyk_returns_it_for_correction(self):
        pk = self.submitted()
        self.send("post", f"/boss/valuations/{pk}/return", {"note": "Ulag gymmat"}, self.boss)
        self.assertIn("Ulag gymmat", self.do(self.manager, "get", "/seller/directives").data["items"][0]["text"])
        self.lines(pk, line("S1", 10, 10, 90))
        self.send("post", f"reconciliation/{pk}/finalize")
        self.send("post", f"valuations/{pk}/submit-to-boss")

    def test_wrong_price_lists_are_refused(self):
        pk = self.submitted()
        for body in ({}, {"items": []}, {"items": "x"}, {"items": ["x"]}, {"items": [{"sku": "S1"}]}, {"prices": None}):
            self.send("post", f"/boss/valuations/{pk}/approve", body, self.boss, 400)

    def test_tiger_down_changes_nothing(self):
        pk = self.submitted(line("S1", 1, 1, 10), line("N1", 1, 1, 10))
        body = {"prices": [{"sku": "S1", "priceTmt": 5}, {"sku": "N1", "priceTmt": 5}]}
        with patch(MODULE + "get_product", side_effect=[SOFA, TigerConnectionError("x")]):
            self.send("post", f"/boss/valuations/{pk}/approve", body, self.boss, 503)
        self.assertFalse(PriceChange.objects.exists())
        self.assertIsNone(Shipment.objects.get().approved_at)


class CostTests(LogisticsBase):
    def test_expenses_replace_the_plan_and_reach_the_accountant(self):
        pk = self.finalized(costs=200)
        self.assertEqual(self.get("customs")["items"][0]["pendingUsd"], 200)
        add = {"recordId": pk, "category": "Ulag (TIR reýs)", "amountUsd": 300}
        self.send("post", "customs/expenses", add, code=201)
        self.assertEqual(self.costs(pk)["S1"], (4, 30, 2535))
        self.send("post", "customs/expenses", {**add, "category": "Meýilleşdirilen çykdajy"}, code=400)
        self.send("patch", f"customs/{pk}/confirm-payment")
        self.send("patch", f"customs/{pk}/confirm-payment", code=409)
        entry = FinanceEntry.objects.get()
        self.assertEqual((entry.kind, entry.amount), ("expense", Decimal("5850.00")))
        self.send("post", "customs/expenses", {**add, "amountUsd": 100}, code=201)
        record = self.get("customs")["items"][0]
        self.assertEqual((record["totalUsd"], record["paidUsd"], record["pendingUsd"]), (400, 300, 100))
        self.send("patch", f"customs/{pk}/confirm-payment")
        self.assertEqual([e.amount for e in FinanceEntry.objects.order_by("id")], [5850, 1950])  # never twice

    def test_paying_the_plan_keeps_the_cost(self):
        pk = self.finalized(costs=200)
        before = self.costs(pk)
        self.send("patch", f"customs/{pk}/confirm-payment")
        self.assertEqual(self.costs(pk), before)
        self.assertEqual(self.get("customs")["items"][0]["statusKey"], "cleared")

    def test_rate_changes_open_costs_but_not_approved_ones(self):
        done, open_ = self.submitted(line("S1", 1, 1, 100), costs=0), self.finalized(line("S1", 1, 1, 100), number="INV-2", costs=0)
        self.send("post", f"/boss/valuations/{done}/approve", {"prices": [{"sku": "S1", "priceTmt": 8500}]}, self.boss)
        data = self.send("patch", "settings", {"exchangeRateTmt": 20, "autoShortagePdf": True})["settings"]
        self.assertEqual((data["exchangeRateTmt"], data["autoShortagePdf"]), (20, False))
        self.assertEqual((self.costs(done)["S1"][2], self.costs(open_)["S1"][2]), (1950, 2000))
        self.send("post", "customs/expenses", {"recordId": done, "category": "Broker & Terminal", "amountUsd": 1}, code=409)
        self.send("patch", "settings", {"currencyOption": "EUR (€) — 21.20 TMT", "exchangeRateTmt": 21.2}, code=400)

    def test_sharing_by_weight_and_by_value(self):
        pk = self.batch(costs=90)
        data = sheet(["SKU", "Invoice Qty", "Packing Qty", "Price USD", "Weight KG"], ["A", 1, 1, 100, 20], ["B", 1, 1, 200, 10])
        self.upload(pk, packingList=SimpleUploadedFile("a.xlsx", data))
        self.send("post", f"reconciliation/{pk}/finalize")
        self.assertEqual([c[1] for c in self.costs(pk).values()], [30, 60])
        self.send("patch", "settings", {"costAllocationRule": "Agrama görä paýlamak (kg)"})
        self.assertEqual([c[1] for c in self.costs(pk).values()], [60, 30])
        # No volumes in the file: by value again, never a free product
        self.send("patch", "settings", {"costAllocationRule": "Göwrüme görä paýlamak (m³)"})
        self.assertEqual([c[1] for c in self.costs(pk).values()], [30, 60])

    def upload(self, pk, code=200, **files):
        self.client.force_authenticate(self.manager)
        with tempfile.TemporaryDirectory() as folder, override_settings(PRIVATE_MEDIA_ROOT=folder):
            res = self.client.post(f"{API}/logistics/invoices/upload", {"batchId": pk, **files}, format="multipart")
        self.assertEqual(res.status_code, code, res.data)
        return res.data

    def test_invoice_list_then_packing_list(self):
        pk = self.batch()
        first = b"sku;name;invoice_qty;price_usd\nA;Diwan;5;100,5\nB;Stol;2;50\n"
        packing = b"code,qty\nA,4\nC,1\n"
        self.upload(pk, 400, packingList=SimpleUploadedFile("p.csv", packing))  # no prices known yet
        got = self.upload(pk, packingList=SimpleUploadedFile("i.csv", first))["batch"]
        self.assertEqual((got["invoiceTotalUsd"], got["reconciliationKind"]), (602.5, "pending"))
        self.upload(pk, packingList=SimpleUploadedFile("p.csv", packing))
        rows = {r["sku"]: r["diffQty"] for r in self.get(f"reconciliation/{pk}")["items"]}
        self.assertEqual(rows, {"A": -1, "B": -2, "C": 1})
        self.upload(pk, 400, invoice=SimpleUploadedFile("i.pdf", b"<html>"))

    def test_files_are_private(self):
        pk = self.batch()
        with tempfile.TemporaryDirectory() as folder, override_settings(PRIVATE_MEDIA_ROOT=folder):
            self.client.force_authenticate(self.manager)
            self.client.post(f"{API}/logistics/invoices/upload", {"batchId": pk, "invoice": SimpleUploadedFile("i.pdf", b"%PDF-1.4 x")}, format="multipart")
            url = self.get("invoices")["items"][0]["invoiceUrl"]
            res = self.client.get(API + url)
            self.assertEqual(b"".join(res.streaming_content), b"%PDF-1.4 x")
            self.get(url, self.seller, code=403)
        self.get(f"batches/{pk}/files/packing-list", code=404)


class OtherTests(LogisticsBase):
    def test_filters_profile_and_ids(self):
        self.batch(), self.batch("INV-2", country="Hytaý", factoryName="Foshan", transportMode="Deňiz")
        self.assertEqual(len(self.get("orders?country=Hytaý")["items"]), 1)
        self.assertEqual(len(self.get("invoices?supplier=Foshan&status=ready")["items"]), 1)
        self.assertEqual(self.get("valuations/none")["batch"]["id"], "")
        self.assertEqual(self.get("reconciliation/%23INV-2")["batch"]["invoiceNo"], "#INV-2")
        self.send("patch", "orders/IMP-2026-999/stage", {"stage": 2}, code=404)
        self.send("patch", "orders/INV-2/stage", {"stage": 5}, code=400)
        data = self.send("patch", "profile", {"fullName": "Begenç A", "workSchedule": "09-18"})["profile"]
        self.assertEqual((data["fullName"], data["workSchedule"]), ("Begenç A", "09-18"))
        self.finalized(number="INV-3")
        self.assertEqual(self.get("profile")["profile"]["kpi"]["reconciliationAccuracy"], "100%")
        json.dumps(self.get("dashboard"))


class FileTests(SimpleTestCase):
    def test_numbers_and_titles(self):
        rows = read_products("a.csv", "\ufeffZawod;;\nKod;Ady;Sany;Baha\nA;Diwan;3;1 250,50\n;Jemi;3;\n".encode())
        self.assertEqual(rows, [{"sku": "A", "name": "Diwan", "actual_qty": 3, "unit_price_usd": Decimal("1250.50")}])

    def test_bad_files(self):
        for name, data in (("a.pdf", b"x"), ("a.xlsx", b"not a zip"), ("a.csv", b"\xff\xfe"), ("a.csv", b"name,qty\nA,1"),
                           ("a.csv", b"sku,qty\nA,x"), ("a.csv", b"sku,qty\nA,-1"), ("a.csv", b"sku,qty\nA,1.5"),
                           ("a.csv", b"sku,qty\nA,1\nA,2"), ("a.csv", b"sku,qty\n"), ("a.csv", b"sku,name\nA,b"),
                           ("a.csv", b"sku,qty\nA,NaN"), ("a.csv", b"sku,qty\n" + b"A,1\n" * 2001), ("a.csv", b"")):
            with self.assertRaises(BadFile, msg=data[:20]):
                read_products(name, data)
