"""Saýlan app step 3: checklists, stock pages, photos, vehicles, profiles and settings."""

import shutil
import tempfile
from datetime import time, timedelta
from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone

from crm.models import CountLine, InventoryCount, ItemPlace, OrderPhoto, StockMovement, Vehicle
from crm.tests_app_orders import CHAIR, SOFA, OrderBase
from hr.models import ChecklistEntry, ChecklistTemplate, Task
from tiger.client import TigerConnectionError
from users.enums import Roles
from users.models import Role, Staff
from users.tests_app_api import make_staff

PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 32


class PageBase(OrderBase):
    def setUp(self):
        super().setUp()

        def products(search=None, code=None, limit=500):
            rows = [SOFA, CHAIR]
            return [p for p in rows if not search or search.upper() in f"{p['code']} {p['name']}"][:limit]

        for target, side in (
            ("api.v1.app.stock.get_products", products),
            ("api.v1.app.stock.get_product", {"S1": SOFA, "C1": CHAIR}.get),
        ):
            patcher = patch(target, side_effect=side)
            patcher.start()
            self.addCleanup(patcher.stop)


class ChecklistTests(PageBase):
    def test_seller_day(self):
        data = self.do(self.seller, "get", "/seller/checklist").data
        self.assertEqual((data["summary"]["total"], data["summary"]["pending"]), (6, 6))
        task = data["items"][0]
        self.assertEqual(task["deadlineLabel"], "09:00-a çenli")
        base = f"/seller/checklist/{task['id']}"
        first = {**task["subTasks"][0], "completed": True, "label": "Hacked"}
        res = self.do(self.seller, "patch", f"{base}/subtasks", {"sub_tasks": [first]})
        self.assertEqual(res.data["task"]["status"], "Işlenilýär")
        self.assertNotEqual(res.data["task"]["subTasks"][0]["label"], "Hacked")
        res = self.do(self.seller, "post", f"{base}/complete", {"note": "ok", "sub_tasks": []})
        self.assertEqual((res.status_code, res.data["task"]["status"]), (201, "Tamamlandy"))
        data = self.do(self.seller, "get", "/seller/checklist").data
        self.assertEqual((data["summary"]["completed"], data["summary"]["completion_pct"]), (1, 17))
        short = self.do(self.seller, "get", "/seller/tasks").data
        self.assertTrue(short[0]["completed"])
        res = self.do(self.seller, "patch", f"/seller/tasks/{task['id']}", {"completed": False})
        self.assertFalse(res.data["task"]["completed"])

    def test_each_person_and_day_is_separate(self):
        mine = self.do(self.seller, "get", "/seller/tasks").data[0]["id"]
        self.assertNotEqual(self.do(self.jemal, "get", "/seller/tasks").data[0]["id"], mine)
        path = f"/seller/tasks/{mine}"
        self.assertEqual(self.do(self.jemal, "patch", path, {"completed": True}).status_code, 404)
        ChecklistEntry.objects.update(date=timezone.localdate() - timedelta(days=1))
        self.assertEqual(self.do(self.seller, "patch", path, {"completed": True}).status_code, 404)
        self.assertEqual(len(self.do(self.seller, "get", "/seller/tasks").data), 6)

    def test_baslyk_changes_duties(self):
        ChecklistTemplate.objects.filter(panel="KASSIR").update(is_active=False)
        ChecklistTemplate.objects.create(
            panel="KASSIR", title="Täze", steps="a\n\nb", deadline=time(10), phase="closing"
        )
        data = self.do(self.cashier, "get", "/cashier/checklist").data
        self.assertEqual([i["title"] for i in data["items"]], ["Täze"])
        self.assertEqual(len(data["items"][0]["subSteps"]), 2)
        self.assertEqual(data["summary"]["counts"], {"all": 1, "morning": 0, "midday": 0, "closing": 1})
        path = f"/cashier/checklist/{data['items'][0]['id']}/complete"
        res = self.do(self.cashier, "post", path, {"sub_steps": []})
        self.assertEqual(res.data["task"]["status"], "Tamamlandy")

    def test_driver_flips_items(self):
        item = self.do(self.driver, "get", "/delivery/dashboard").data["checklist"][0]
        path = f"/delivery/checklist/{item['id']}"
        self.assertTrue(self.do(self.driver, "patch", path).data["item"]["completed"])
        self.assertFalse(self.do(self.driver, "patch", path).data["item"]["completed"])


class StockTests(PageBase):
    def test_inventory_filters_and_places(self):
        self.order()
        res = self.do(self.keeper, "patch", "/warehouse/inventory/S1/location", {"zone": "B-Zolagy • P-12"})
        self.assertEqual(res.status_code, 200)
        data = self.do(self.keeper, "get", "/warehouse/inventory").data
        sofa = data["items"][0]
        self.assertEqual((sofa["stockCount"], sofa["reservedCount"]), (5, 1))
        self.assertEqual((sofa["zoneGroup"], sofa["categoryKey"], sofa["status"]), ("B-Zolagy", "sofas", "Ýeterlik"))
        self.assertEqual((data["kpi"]["availableStock"], data["tabCounts"]["lowStock"]), (5, 1))
        self.client.force_authenticate(user=Staff.objects.get(pk=self.keeper.pk))
        get = lambda **q: [i["sku"] for i in self.client.get("/api/v1/warehouse/inventory", q).data["items"]]
        self.assertEqual((get(category="low-stock"), get(zone="B-Zolagy"), get(category="kitchen")), (["C1"], ["S1"], ["C1"]))

    def test_stock_itself_cannot_be_edited_here(self):
        res = self.do(self.keeper, "patch", "/warehouse/inventory/S1/location", {"stockDelta": 5})
        self.assertEqual(res.status_code, 400)
        res = self.do(self.keeper, "post", "/warehouse/inventory", {"sku": "X"})
        self.assertEqual((res.status_code, res.data["detail"].code), (409, "not_available"))
        self.assertEqual(self.do(self.keeper, "patch", "/warehouse/inventory/no/location", {"zone": "A"}).status_code, 404)
        self.assertFalse(ItemPlace.objects.exists())

    def test_movements_and_operator_queue(self):
        order = self.loaded()
        res = self.do(self.keeper, "post", "/warehouse/inbound", {"productName": "Diwan", "sku": "S1", "zone": "A", "quantity": 3, "supplier": "Zeem"})
        self.assertEqual(res.status_code, 201)
        move = {"type": "out", "productName": "Stul", "sku": "C1", "sourceOrOrder": "", "quantityText": "-2,5 sany", "zone": "", "waybillNo": "N1", "syncLogoTiger": True}
        self.assertEqual(self.do(self.keeper, "post", "/warehouse/movements", move).status_code, 201)
        for text in ("sany", "0", "1.2.3"):
            res = self.do(self.keeper, "post", "/warehouse/movements", {**move, "quantityText": text})
            self.assertEqual(res.status_code, 400, text)
        data = self.do(self.keeper, "get", "/warehouse/movements").data
        self.assertEqual(data["tabCounts"], {"all": 3, "inCount": 1, "outCount": 2, "pendingCount": 3})
        self.assertEqual((data["kpi"]["todayIn"], data["kpi"]["todayOut"]), (3, 3.5))
        self.assertIn(order.code, [i["code"] for i in data["items"]])
        self.client.force_authenticate(user=Staff.objects.get(pk=self.keeper.pk))
        for query, count in (({"date": "2020-01-01"}, 0), ({"date": "17 Dekabr 2026"}, 3), ({"type": "in"}, 1), ({"search": "n1"}, 1)):
            self.assertEqual(len(self.client.get("/api/v1/warehouse/movements", query).data["items"]), count, query)

        queue = self.do(self.operator, "get", "/crm/tiger-queue/movements/").data
        self.assertEqual(queue["count"], 2)
        path = f"/crm/tiger-queue/movements/{queue['results'][0]['id']}/entered/"
        self.assertEqual(self.do(self.keeper, "post", path, {"fiche_no": "F"}).status_code, 403)
        self.assertEqual(self.do(self.operator, "post", path, {"fiche_no": "F"}).status_code, 200)
        self.assertEqual(self.do(self.operator, "post", path, {"fiche_no": "G"}).status_code, 409)
        self.assertEqual(StockMovement.objects.filter(tiger_entered_at=None).count(), 1)

    def test_inventory_count(self):
        self.assertEqual(self.do(self.keeper, "get", "/warehouse/audit").data["kpi"]["statusLabel"], "Başlanmady")
        self.loaded()  # one sofa has left the building, Tiger still counts five
        scan = lambda code, qty: self.do(self.keeper, "post", "/warehouse/audit/scan", {"skuOrBarcode": code, "physicalQty": qty})
        self.assertIn("gabat geldi", scan("S1", 4).data["message"])
        self.assertIn("tapawut -1", scan("stul", 0).data["message"])
        self.assertEqual((scan("zzz", 1).status_code, scan("1", 1).status_code, scan("S1", -1).status_code), (400, 400, 400))
        audit = self.do(self.keeper, "get", "/warehouse/audit").data
        self.assertEqual((audit["kpi"]["checkedCount"], audit["kpi"]["discrepancyCount"]), (2, 1))
        tiger = self.do(self.keeper, "get", "/warehouse/logo-tiger/status").data
        self.assertEqual((tiger["kpi"]["matchPercent"], tiger["tabCounts"]["discrepancies"]), (50, 1))

        path = f"/warehouse/audit/{audit['auditId']}/finalize"
        self.assertEqual(self.do(self.keeper, "post", path, {"startNew": True}).status_code, 400)
        self.assertIn("1 tapawut", self.do(self.keeper, "post", path, {"syncLogoTiger": True}).data["message"])
        self.assertEqual(self.do(self.keeper, "post", path, {}).status_code, 400)
        self.assertEqual(self.do(self.keeper, "post", path, {"startNew": True}).status_code, 200)
        self.assertEqual((InventoryCount.objects.count(), CountLine.objects.count()), (2, 2))

    def test_supplier_order_reaches_purchasing(self):
        buyer = make_staff("buyer", Roles.SATYN_ALMA)
        self.assertEqual(self.do(self.keeper, "post", "/warehouse/supplier-order", {}).status_code, 400)
        res = self.do(self.keeper, "post", "/warehouse/supplier-order", {"itemIds": ["C1"], "note": "Gyssagly"})
        self.assertEqual(res.status_code, 201)
        self.assertEqual(list(Task.objects.get().assigned_to.all()), [buyer])
        self.assertIn("STUL", self.do(buyer, "get", "/seller/directives").data["items"][0]["text"])

    def test_tiger_check_is_honest(self):
        for user, path in ((self.keeper, "/warehouse/logo-tiger/sync"), (self.keeper, "/warehouse/logo-tiger/test-connection"), (self.cashier, "/cashier/tiger-sync"), (self.cashier, "/cashier/tiger-sync/run")):
            module = "stock" if user == self.keeper else "cashier"
            with patch(f"api.v1.app.{module}.tiger_latency_ms", return_value=12):
                self.assertIn("12 ms", self.do(user, "post", path).data["message"])
            with patch(f"api.v1.app.{module}.tiger_latency_ms", side_effect=TigerConnectionError("x")):
                self.assertEqual(self.do(user, "post", path).status_code, 503)

    def test_cashier_tiger_page(self):
        order = self.paid()
        data = self.do(self.cashier, "get", "/cashier/tiger-sync").data
        self.assertEqual((data["summary"]["tiger_synced_pct"], data["records"][0]["status"]), (0, "pending"))
        self.do(self.operator, "post", f"/crm/tiger-queue/{order.pk}/entered/", {"fiche_no": "F9"})
        data = self.do(self.cashier, "get", "/cashier/tiger-sync").data
        self.assertEqual((data["summary"]["tiger_synced_pct"], data["records"][0]["tigerRef"]), (100, "F9"))


class DriverTests(PageBase):
    def setUp(self):
        super().setUp()
        folder = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, folder, ignore_errors=True)
        settings = override_settings(PRIVATE_MEDIA_ROOT=folder)
        settings.enable()
        self.addCleanup(settings.disable)
        field = OrderPhoto._meta.get_field("file")
        patcher = patch.object(field.storage, "_location", folder)
        patcher.start()
        self.addCleanup(patcher.stop)
        field.storage.__dict__.pop("location", None)
        field.storage.__dict__.pop("base_location", None)

    def upload(self, user, order, content=PNG, **data):
        self.client.force_authenticate(user=Staff.objects.get(pk=user.pk))
        body = {"file": SimpleUploadedFile("evil.php", content), "label": "Öňi", **data}
        return self.client.post(f"/api/v1/delivery/orders/{order.pk}/photos", body, format="multipart")

    def test_photo_proof(self):
        order = self.loaded()
        step = f"/delivery/orders/{order.pk}/step"
        self.assertEqual(self.upload(self.driver, order).status_code, 409)  # not taken yet
        self.do(self.driver, "patch", step, {"step": "departed"})
        self.assertEqual(self.do(self.driver, "patch", step, {"step": "photo_uploaded"}).status_code, 400)
        res = self.do(self.driver, "post", f"/delivery/orders/{order.pk}/photos", {"label": "x", "kind": "photo"})
        self.assertEqual(res.status_code, 400)  # what the app sends today: no file
        self.assertEqual(self.upload(self.driver, order, b"<?php echo 1;").status_code, 400)
        self.assertEqual(self.upload(self.driver2, order).status_code, 404)

        res = self.upload(self.driver, order)
        self.assertEqual((res.status_code, res.data["order"]["status"]), (201, "approved"))
        self.assertTrue(OrderPhoto.objects.get().file.name.endswith(".png"))
        res = self.do(self.driver, "patch", step, {"step": "photo_uploaded"})
        self.assertEqual((res.data["order"]["hasPhotoProof"], res.data["order"]["photoCount"]), (True, 1))
        page = self.do(self.driver, "get", "/delivery/photos").data
        url = page["orders"][0]["assets"][0]["url"].removeprefix("/api/v1")
        for user, expected in ((self.driver, 200), (self.seller, 200), (self.boss, 200), (self.driver2, 404), (self.jemal, 404), (self.cashier, 404), (None, 401)):
            self.assertEqual(self.do(user, "get", url).status_code, expected, user)

    def test_vehicle_tools_and_issues(self):
        page = self.do(self.driver, "get", "/delivery/vehicle-tools").data
        self.assertEqual(page["kpi"]["vehicleName"], "Ulag bellenmedi")
        self.assertEqual(self.do(self.driver, "post", "/delivery/tools/confirm").status_code, 400)
        Vehicle.objects.create(name="HiAce", plate="10-AG-345", driver=self.driver, details="Model: 2018", tools="Açar\nŞurupowýort")
        self.assertEqual(self.do(self.driver, "post", "/delivery/tools/confirm").status_code, 200)
        issue = {"category": "tools", "title": "Açar döwüldi", "description": ""}
        self.assertEqual(self.do(self.driver, "post", "/delivery/vehicle/report-issue", issue).status_code, 201)
        page = self.do(self.driver, "get", "/delivery/vehicle-tools").data
        self.assertEqual((page["specs"][0], len(page["tools"])), ({"label": "Model", "value": "2018"}, 2))
        self.assertIn("1 açyk", page["kpi"]["toolsSub"])
        self.assertIn("Serdar", page["confirmedNote"])

    def test_no_invented_places(self):
        self.loaded()
        self.assertEqual(self.do(self.driver, "get", "/delivery/route").data["stops"], [])
        self.assertEqual(self.do(self.driver, "get", "/delivery/vehicles").data, [])


class PersonalPageTests(PageBase):
    def test_profile_changes_name_phone_and_login(self):
        body = {"fullName": "Serdar Nurmyradow", "phone": "+993 65 00-11-22", "email": "s@x.tm", "telegram": "@s", "driverLicense": "B", "language": "Rusça (RU)", "notifications": {"soundOnNewOrder": False, "bogus": True}, "is_staff": True}
        res = self.do(self.driver, "put", "/delivery/profile", body)
        profile = res.data["profile"]
        self.assertEqual((profile["fullName"], profile["phone"]), ("Serdar Nurmyradow", "+993 65 00-11-22"))
        self.assertEqual((profile["telegram"], profile["language"]), ("@s", "Rusça (RU)"))
        self.assertFalse(profile["notifications"]["soundOnNewOrder"])
        self.assertNotIn("bogus", profile["notifications"])
        self.assertFalse(Staff.objects.get(pk=self.driver.pk).is_staff)
        self.client.force_authenticate(user=None)
        self.assertEqual(self.login("65001122").status_code, 200)

    def test_profile_rejects_taken_or_empty_phone(self):
        for phone in ("65123456", ""):
            self.assertEqual(self.do(self.driver, "put", "/delivery/profile", {"phone": phone}).status_code, 400)

    def test_every_profile_and_settings_page_saves(self):
        for user, base, method in ((self.seller, "/seller", "patch"), (self.cashier, "/cashier", "patch"), (self.keeper, "/warehouse", "patch")):
            res = self.do(user, method, f"{base}/profile", {"fullName": "Täze At"})
            self.assertEqual(res.data["profile"]["fullName"], "Täze At", base)
        res = self.do(self.cashier, "patch", "/cashier/settings", {"theme": "dark", "autoTigerSync": True, "twoFactorEnabled": True, "x": 1, "hotkeysEnabled": "yes"})
        saved = res.data["settings"]
        self.assertEqual((saved["theme"], saved["hotkeysEnabled"]), ("dark", True))
        self.assertEqual((saved["autoTigerSync"], saved["twoFactorEnabled"]), (False, False))  # not implemented
        self.assertNotIn("x", saved)
        self.do(self.driver, "put", "/delivery/settings", {"navigation": {"voiceGuidance": False}})
        nav = self.do(self.driver, "get", "/delivery/settings").data["navigation"]
        self.assertEqual((nav["voiceGuidance"], nav["defaultNavApp"]), (False, "Google Maps"))
        self.assertEqual(self.do(self.keeper, "patch", "/warehouse/settings", [1]).status_code, 400)

    def test_seller_kpi_and_activity(self):
        order = self.order()
        data = self.do(self.seller, "get", "/seller/profile").data
        self.assertEqual(data["kpi"]["monthlySalesTmt"], 8500)
        self.assertIn(order.code, data["recentActivity"][0]["text"])

    def test_actions_without_substance_are_refused(self):
        for user, method, path in (
            (self.seller, "get", "/seller/bonuses/export-pdf"), (self.cashier, "get", "/cashier/bonuses/export-pdf"),
            (self.cashier, "get", "/cashier/tiger-sync/export"), (self.cashier, "post", "/cashier/printer/test"),
            (self.keeper, "get", "/warehouse/logo-tiger/export"), (self.keeper, "get", "/warehouse/movements/m-1/waybill-pdf"),
            (self.driver, "get", "/delivery/bonuses/export-pdf"), (self.driver, "post", "/delivery/route/optimize"),
        ):
            res = self.do(user, method, path)
            self.assertEqual((res.status_code, res.data["code"]), (409, "not_available"), path)

    def test_pages_belong_to_their_panel(self):
        pages = {
            self.seller: ("/seller/checklist", "/seller/tasks", "/seller/bonuses", "/seller/profile"),
            self.cashier: ("/cashier/checklist", "/cashier/bonuses", "/cashier/profile", "/cashier/settings", "/cashier/tiger-sync"),
            self.keeper: ("/warehouse/inventory", "/warehouse/movements", "/warehouse/audit", "/warehouse/logo-tiger/status", "/warehouse/settings", "/warehouse/profile"),
            self.driver: ("/delivery/photos", "/delivery/route", "/delivery/vehicle-tools", "/delivery/bonuses", "/delivery/settings", "/delivery/profile"),
        }
        for owner, paths in pages.items():
            for path in paths:
                for user in pages:
                    expected = 200 if user == owner else 403
                    self.assertEqual(self.do(user, "get", path).status_code, expected, (user, path))
        role = Role.objects.get(name=Roles.SKLADCY)
        Role.objects.filter(pk=role.pk).update(access={**role.access, "createEdit": False})
        self.assertEqual(self.do(self.keeper, "post", "/warehouse/inbound", {}).status_code, 403)
        self.assertEqual(self.do(self.keeper, "patch", "/warehouse/profile", {"fullName": "A"}).status_code, 200)
