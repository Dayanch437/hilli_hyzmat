"""The Saýlan app contract: exact paths, field names and access rules of step 1."""

from datetime import timedelta
from unittest.mock import patch

from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from users.enums import AccessKey, Panel, Roles
from users.models import Role, Staff

PASSWORD = "Password123!"
API = "/api/v1"


def make_staff(username, *roles, **extra):
    staff = Staff.objects.create_user(username=username, password=PASSWORD, **extra)
    staff.roles.set(Role.objects.filter(name__in=roles))
    return staff


class AppBase(APITestCase):
    def setUp(self):
        self.boss = make_staff("boss", Roles.BASLYK, first_name="Döwran", last_name="S.")
        self.seller = make_staff(
            "merdan", Roles.SATYJY, first_name="Merdan", last_name="K.", phone_number="65123456"
        )

    def login(self, username, password=PASSWORD):
        return self.client.post(
            f"{API}/auth/login", {"username": username, "password": password}, format="json"
        )

    def use(self, token):
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    def call(self, method, path, data=None):
        return getattr(self.client, method)(f"{API}{path}", data, format="json")


class AppAuthTests(AppBase):
    def test_login_and_me_match_contract(self):
        res = self.login("+993 65 12-34-56")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(set(res.data), {"success", "token", "user"})
        user = res.data["user"]
        self.assertEqual(user["id"], str(self.seller.pk))
        self.assertEqual((user["name"], user["role"]), ("Merdan K.", "SATYJY"))
        self.assertEqual((user["phone"], user["titleTm"]), ("+993 65 12-34-56", "Satyjy"))
        self.use(res.data["token"])
        self.assertEqual(self.call("get", "/auth/me").data, user)

    def test_phone_the_way_the_app_rewrites_it(self):
        # The app puts "+993 " before any login that starts with a digit
        for typed in ("+993 65123456", "+993 865123456"):
            self.assertEqual(self.login(typed).status_code, 200, typed)

    def test_role_code_for_every_panel(self):
        expected = {
            Roles.BASLYK: "BOSS",
            Roles.KOMMERSIAL_DIREKTOR: "KOMMERSIYA_DIR",
            Roles.LOGISTIKACY: "LOGISTIKACY",
            Roles.SKLADCY: "SKLADCY",
            Roles.SATYJY: "SATYJY",
            Roles.KASSIR: "KASSIR",
            Roles.BASH_BUGALTER: "BUHGALTER",
            Roles.SURUJI: "ELTIP_BERIJI",
            Roles.YUKCI: "ELTIP_BERIJI",
            Roles.ISGARLER_BOLUMI: "HR",
            Roles.OPERATOR_TIGER: "TIGER_OPERATOR",
        }
        for i, (role, code) in enumerate(expected.items()):
            make_staff(f"u{i}", role)
            self.assertEqual(self.login(f"u{i}").data["user"]["role"], code)

    def test_login_failures(self):
        self.assertEqual(self.login("merdan", "wrong").status_code, 401)
        self.assertEqual(self.login("nobody").status_code, 401)
        self.assertEqual(self.call("post", "/auth/login", {}).status_code, 400)
        make_staff("nopanel", Roles.SSM)
        self.assertEqual(self.login("nopanel").data["code"], "no_panel")
        self.seller.is_active = False
        self.seller.save()
        self.assertEqual(self.login("merdan").status_code, 401)

    def test_login_lasts_a_working_day(self):
        self.use(self.login("merdan").data["token"])
        now = timezone.now()
        for hours, expected in ((11, 200), (13, 401)):
            with patch(
                "rest_framework_simplejwt.tokens.aware_utcnow",
                return_value=now + timedelta(hours=hours),
            ), patch("jwt.api_jwt.datetime") as clock:
                clock.now.return_value = now + timedelta(hours=hours)
                self.assertEqual(self.call("get", "/auth/me").status_code, expected, hours)

    def test_change_password_ends_other_sessions_only(self):
        phone = self.login("merdan").data["token"]
        desktop = self.login("merdan").data["token"]
        self.use(desktop)
        bad = {"currentPassword": "nope", "newPassword": "MyOwnPass789!"}
        self.assertEqual(self.call("post", "/auth/change-password", bad).status_code, 400)
        weak = {"currentPassword": PASSWORD, "newPassword": "1234"}
        self.assertEqual(self.call("post", "/auth/change-password", weak).status_code, 400)

        good = {"currentPassword": PASSWORD, "newPassword": "MyOwnPass789!"}
        self.assertTrue(self.call("post", "/auth/change-password", good).data["success"])
        self.assertEqual(self.call("get", "/auth/me").status_code, 200)
        self.use(phone)
        self.assertEqual(self.call("get", "/auth/me").status_code, 401)
        self.assertEqual(self.login("merdan", "MyOwnPass789!").status_code, 200)

    def test_revoke_other_sessions_also_stops_refresh_tokens(self):
        other = self.client.post(
            reverse("auth-login"), {"username": "merdan", "password": PASSWORD}, format="json"
        ).data
        current = self.login("merdan").data["token"]
        self.use(current)
        self.assertTrue(self.call("post", "/auth/sessions/revoke-others", {}).data["success"])
        self.assertEqual(self.call("get", "/auth/me").status_code, 200)
        self.use(other["access"])
        self.assertEqual(self.call("get", "/auth/me").status_code, 401)
        self.client.credentials()
        res = self.client.post(reverse("auth-refresh"), {"refresh": other["refresh"]}, format="json")
        self.assertEqual(res.status_code, 401)

    def test_password_reset_signs_the_person_out(self):
        token = self.login("merdan").data["token"]
        self.client.force_authenticate(user=self.boss)
        self.client.post(reverse("staff-reset-password", kwargs={"pk": self.seller.pk}), {})
        self.client.force_authenticate(user=None)
        self.use(token)
        self.assertEqual(self.call("get", "/auth/me").status_code, 401)


class AppManagementTests(AppBase):
    ROLES = "/boss/rbac/roles"

    def setUp(self):
        super().setUp()
        self.client.force_authenticate(user=self.boss)

    def role(self, role_id):
        return next(r for r in self.call("get", self.ROLES).data if r["id"] == role_id)

    def test_everything_is_baslyk_only(self):
        calls = (
            ("get", self.ROLES), ("post", self.ROLES), ("delete", f"{self.ROLES}/role-1"),
            ("patch", f"{self.ROLES}/role-satyjy/toggle"),
            ("put", f"{self.ROLES}/role-satyjy/permissions"),
            ("get", "/boss/employees"), ("post", "/boss/employees"),
            ("patch", f"/boss/employees/{self.seller.pk}/toggle-status"),
            ("put", f"/boss/employees/{self.seller.pk}/permissions"),
            ("get", "/boss/dashboard-config"), ("patch", "/boss/dashboard-config"),
        )
        for user, expected in (
            (make_staff("hr", Roles.ISGARLER_BOLUMI), 403),
            (make_staff("kd", Roles.KOMMERSIAL_DIREKTOR), 403),
            (None, 401),
        ):
            self.client.force_authenticate(user=user)
            for method, path in calls:
                self.assertEqual(self.call(method, path, {}).status_code, expected, (method, path))

    def test_role_list_shape(self):
        make_staff("driver", Roles.SURUJI)
        make_staff("loader", Roles.YUKCI)
        roles = self.call("get", self.ROLES).data
        ids = [r["id"] for r in roles]
        self.assertEqual(len(ids), len(set(ids)))
        for app_id in ("role-boss", "role-kommersiya", "role-satyjy", "role-kassir", "role-hr",
                       "role-buhgalter", "role-skladcy", "role-eltip", "role-logistikacy"):
            self.assertIn(app_id, ids)
        seller = self.role("role-satyjy")
        self.assertEqual(seller["roleKey"], "SATYJY")
        self.assertEqual(seller["staffSummary"], "1 işgär (Merdan K.)")
        self.assertEqual(set(seller["permissions"]), set(AccessKey.values))
        self.assertEqual(seller["grantedCount"], sum(seller["permissions"].values()))
        self.assertEqual(self.role("role-eltip")["staffSummary"], "2 işgär")
        self.assertEqual(self.role("role-boss")["grantedCount"], 10)

    def test_toggle_reaches_real_sign_in(self):
        path = f"{self.ROLES}/role-satyjy/toggle"
        res = self.call("patch", path, {"enabled": False})
        self.assertEqual(res.data, {"success": True, "id": "role-satyjy", "enabled": False})
        self.client.force_authenticate(user=None)
        login = self.login("merdan")
        self.assertEqual((login.status_code, login.data["code"]), (403, "panel_disabled"))

    def test_driver_switches_cover_both_driver_roles(self):
        self.call("patch", f"{self.ROLES}/role-eltip/toggle", {"enabled": False})
        states = Role.objects.filter(name__in=[Roles.SURUJI, Roles.YUKCI])
        self.assertFalse(any(r.is_enabled for r in states))

    def test_role_permissions_reach_the_api(self):
        path = f"{self.ROLES}/role-satyjy/permissions"
        self.assertEqual(self.call("put", path, {"permissions": {"x": True}}).status_code, 400)
        res = self.call("put", path, {"permissions": {"warehouseStock": True}})
        self.assertTrue(res.data["permissions"]["warehouseStock"])
        self.assertFalse(res.data["permissions"]["salesOrders"])
        self.client.force_authenticate(user=Staff.objects.get(pk=self.seller.pk))
        self.assertEqual(self.client.get(reverse("lead-list")).status_code, 403)

    def test_baslyk_role_is_untouchable(self):
        base = f"{self.ROLES}/role-boss"
        self.assertEqual(self.call("patch", f"{base}/toggle", {"enabled": False}).status_code, 400)
        self.assertEqual(self.call("put", f"{base}/permissions", {"permissions": {}}).status_code, 400)
        self.assertEqual(self.call("delete", base).status_code, 400)
        clone = {"name": "Boss 2", "permissions": {}, "clonedFromId": "role-boss"}
        self.assertEqual(self.call("post", self.ROLES, clone).status_code, 400)

    def test_clone_opens_the_same_panel_then_delete(self):
        data = {"name": "Satyjy (Kopiýa)", "permissions": {"salesOrders": True},
                "clonedFromId": "role-satyjy"}
        res = self.call("post", self.ROLES, data)
        self.assertEqual(res.status_code, 201)
        role = res.data["role"]
        self.assertEqual((role["roleKey"], role["isCustom"], role["isCore"]), ("SATYJY", True, False))
        self.assertEqual(self.call("post", self.ROLES, data).status_code, 400)  # same name

        path = f"{self.ROLES}/{role['id']}"
        self.seller.roles.add(Role.objects.get(name=role["name"]))
        self.assertEqual(self.call("delete", path).status_code, 400)
        self.seller.roles.remove(Role.objects.get(name=role["name"]))
        self.assertEqual(self.call("delete", path).data, {"success": True, "id": role["id"]})
        self.assertEqual(self.call("delete", path).status_code, 404)
        self.assertEqual(self.call("delete", f"{self.ROLES}/role-satyjy").status_code, 400)
        self.assertEqual(self.call("delete", f"{self.ROLES}/nonsense").status_code, 404)

    def test_employee_list_hides_baslyk_and_searches(self):
        make_staff("root").__class__.objects.filter(username="root").update(is_superuser=True)
        make_staff("ayna", Roles.KASSIR, first_name="Aýna")
        names = [e["fullName"] for e in self.call("get", "/boss/employees").data]
        self.assertCountEqual(names, ["Aýna", "Merdan K."])
        found = self.client.get(f"{API}/boss/employees", {"search": "Merdan K"}).data
        self.assertEqual(len(found), 1)
        self.assertEqual(found[0]["roleKey"], "SATYJY")
        self.assertNotIn("permissionsOverride", found[0])

    def test_add_employee_then_first_login(self):
        data = {"fullName": "Batyr Kakajanow", "phone": "+993 65 71-22-33",
                "roleKey": "ELTIP_BERIJI", "roleLabel": "Eltip beriji"}
        res = self.call("post", "/boss/employees", data)
        self.assertEqual(res.status_code, 201, res.data)
        employee, password = res.data["employee"], res.data["temporaryPassword"]
        self.assertEqual(employee["fullName"], "Batyr Kakajanow")
        self.assertEqual((employee["roleKey"], employee["active"]), ("ELTIP_BERIJI", True))
        self.assertEqual(self.call("post", "/boss/employees", data).status_code, 400)
        for bad in ({"roleKey": "BOSS"}, {"phone": "123"}, {"fullName": ""}):
            fresh = {**data, "phone": "+993 65 00-00-01", **bad}
            self.assertEqual(self.call("post", "/boss/employees", fresh).status_code, 400, bad)

        self.client.force_authenticate(user=None)
        user = self.login("+993 65 71-22-33", password).data["user"]
        self.assertTrue(user["mustChangePassword"])
        self.assertEqual(user["role"], Panel.ELTIP_BERIJI)

    def test_employee_toggle_and_permissions(self):
        base = f"/boss/employees/{self.seller.pk}"
        self.client.force_authenticate(user=None)
        token = self.login("merdan").data["token"]
        self.client.force_authenticate(user=self.boss)
        res = self.call("put", f"{base}/permissions", {"permissions": {"cashRegister": True}})
        self.assertTrue(res.data["permissions"]["cashRegister"])
        self.assertTrue(
            self.call("get", "/boss/employees").data[0]["permissionsOverride"]["cashRegister"]
        )
        res = self.call("patch", f"{base}/toggle-status", {"active": False})
        self.assertEqual(res.data, {"success": True, "id": str(self.seller.pk), "active": False})
        self.client.force_authenticate(user=None)
        self.use(token)
        self.assertEqual(self.call("get", "/auth/me").status_code, 401)

    def test_baslyk_accounts_cannot_be_changed_here(self):
        base = f"/boss/employees/{self.boss.pk}"
        self.assertEqual(self.call("patch", f"{base}/toggle-status", {"active": False}).status_code, 404)
        self.assertEqual(self.call("put", f"{base}/permissions", {"permissions": {}}).status_code, 404)

    def test_dashboard_config(self):
        path = "/boss/dashboard-config"
        self.assertEqual(self.call("get", path).data["chartType"], "bar")
        self.call("patch", path, {"chartType": "pie", "widgets": {"gpsMap": False}})
        config = self.call("get", path).data
        self.assertEqual((config["chartType"], config["widgets"]["gpsMap"]), ("pie", False))
        self.assertTrue(config["widgets"]["salesChart"])
        self.assertEqual(self.call("patch", path, {"chartType": "3d"}).status_code, 400)
