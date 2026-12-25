"""Login by phone, panels, permission switches and what non-Baslyk managers may not do."""

from unittest.mock import patch

from django.contrib.auth.models import Permission
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from crm.models import Delivery, Lead
from hr.models import Task
from users.enums import AccessKey, Panel, Roles
from users.models import Role, Staff
from users.phones import normalize_phone

PASSWORD = "Password123!"


def make_staff(username, *roles, **extra):
    staff = Staff.objects.create_user(username=username, password=PASSWORD, **extra)
    staff.roles.set(Role.objects.filter(name__in=roles))
    return staff


class Base(APITestCase):
    def setUp(self):
        self.boss = make_staff("boss", Roles.BASLYK)
        self.hr = make_staff("hr", Roles.ISGARLER_BOLUMI)
        self.seller = make_staff("seller", Roles.SATYJY, phone_number="+993 65 12-34-56")
        self.cashier = make_staff("cashier", Roles.KASSIR)

    def as_user(self, user):
        self.client.force_authenticate(user=user)

    def login(self, username, password=PASSWORD):
        return self.client.post(
            reverse("auth-login"), {"username": username, "password": password}, format="json"
        )

    def role_url(self, name):
        return reverse("role-detail", kwargs={"pk": Role.objects.get(name=name).pk})

    def set_role(self, name, **data):
        self.as_user(self.boss)
        res = self.client.patch(self.role_url(name), data, format="json")
        self.assertEqual(res.status_code, status.HTTP_200_OK, res.data)
        return res


class PhoneLoginTests(Base):
    def test_normalize_phone(self):
        for raw in ("+993 65 12-34-56", "99365123456", "65123456", "8 65 12 34 56"):
            self.assertEqual(normalize_phone(raw), "+99365123456")
        self.assertEqual(normalize_phone(None), "")
        self.assertEqual(normalize_phone("+7 900 123 45 67"), "+7 900 123 45 67")

    def test_login_with_username_or_any_phone_format(self):
        for name in ("seller", "+993 65 12-34-56", "65 12 34 56", "865123456"):
            with self.subTest(name=name):
                res = self.login(name)
                self.assertEqual(res.status_code, status.HTTP_200_OK)
                self.assertEqual(res.data["user"]["username"], "seller")
                self.assertEqual(res.data["user"]["panels"], [Panel.SATYJY])
        self.assertEqual(self.login("65123456", "wrong").status_code, 401)
        self.assertEqual(self.login("65999999").status_code, 401)

    def test_username_wins_over_someone_elses_phone(self):
        make_staff("+99365123456")
        self.assertEqual(self.login("+99365123456").data["user"]["username"], "+99365123456")

    def test_shared_phone_never_logs_in_the_wrong_person(self):
        make_staff("twin", phone_number="65123456")
        self.assertEqual(self.login("65123456").status_code, 401)

    def test_phone_must_be_unique_through_api(self):
        self.as_user(self.hr)
        res = self.client.post(
            reverse("staff-list"), {"username": "x", "phone_number": "865123456"}, format="json"
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.as_user(self.cashier)
        res = self.client.patch(reverse("auth-me"), {"phone_number": "65123456"}, format="json")
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)


class ProfileTests(Base):
    def test_person_edits_only_harmless_fields(self):
        self.as_user(self.seller)
        res = self.client.patch(
            reverse("auth-me"),
            {
                "first_name": "Merdan",
                "is_staff": True,
                "is_superuser": True,
                "role_ids": [Role.objects.get(name=Roles.BASLYK).pk],
                "access_override": {"cashRegister": True},
                "tiger_salesman_ref": 5,
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.seller = Staff.objects.get(pk=self.seller.pk)
        self.assertEqual(self.seller.first_name, "Merdan")
        self.assertFalse(self.seller.is_staff or self.seller.is_baslyk)
        self.assertIsNone(self.seller.access_override)
        self.assertIsNone(self.seller.tiger_salesman_ref)


class TemporaryPasswordTests(Base):
    def test_quick_add_by_phone_then_forced_password_change(self):
        self.as_user(self.hr)
        role = Role.objects.get(name=Roles.SATYJY)
        res = self.client.post(
            reverse("staff-list"),
            {"first_name": "Jemal", "phone_number": "+993 65 18-90-12", "role_ids": [role.pk]},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED, res.data)
        temporary = res.data["temporary_password"]
        detail = reverse("staff-detail", kwargs={"pk": res.data["id"]})
        self.assertNotIn("temporary_password", self.client.get(detail).data)

        self.client.force_authenticate(user=None)
        login = self.login("65189012", temporary)
        self.assertTrue(login.data["user"]["must_change_password"])
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")
        res = self.client.post(
            reverse("auth-change-password"),
            {"old_password": temporary, "new_password": "MyOwnPass789!"},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertFalse(self.client.get(reverse("auth-me")).data["must_change_password"])

    def test_reset_without_password_returns_a_temporary_one(self):
        self.as_user(self.hr)
        res = self.client.post(
            reverse("staff-reset-password", kwargs={"pk": self.seller.pk}), {}, format="json"
        )
        self.client.force_authenticate(user=None)
        login = self.login("seller", res.data["temporary_password"])
        self.assertEqual(login.status_code, status.HTTP_200_OK)

    def test_username_or_phone_required(self):
        self.as_user(self.hr)
        res = self.client.post(reverse("staff-list"), {"first_name": "X"}, format="json")
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)


class PanelTests(Base):
    def test_panels_per_role(self):
        self.assertEqual(self.boss.get_panels(), list(Panel.values))
        self.assertEqual(self.hr.get_panels(), [Panel.HR])
        self.assertEqual(make_staff("d", Roles.SURUJI).get_panels(), [Panel.ELTIP_BERIJI])
        self.assertEqual(make_staff("w", Roles.SKLADCY).get_panels(), [Panel.SKLADCY])
        self.assertEqual(make_staff("l", Roles.LOGISTIKACY).get_panels(), [Panel.LOGISTIKACY])
        self.assertEqual(make_staff("none").get_panels(), [])

    def test_switching_a_role_off_blocks_login_and_live_sessions(self):
        token = self.login("seller").data["access"]
        self.set_role(Roles.SATYJY, is_enabled=False)
        self.client.force_authenticate(user=None)

        self.assertEqual(self.login("seller").status_code, status.HTTP_401_UNAUTHORIZED)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        self.assertEqual(self.client.get(reverse("auth-me")).status_code, 401)

        self.client.credentials()
        self.set_role(Roles.SATYJY, is_enabled=True)
        self.client.force_authenticate(user=None)
        self.assertEqual(self.login("seller").status_code, status.HTTP_200_OK)

    def test_second_role_keeps_working_without_the_disabled_ones_rights(self):
        both = make_staff("both", Roles.SATYJY, Roles.SURUJI)
        self.set_role(Roles.SATYJY, is_enabled=False)
        both = Staff.objects.get(pk=both.pk)
        self.assertFalse(both.is_locked_out)
        self.assertEqual(both.get_panels(), [Panel.ELTIP_BERIJI])
        self.assertFalse(both.get_access()[AccessKey.SALES_ORDERS])


class RoleManagementTests(Base):
    def test_only_baslyk_manages_roles(self):
        for user in (self.hr, self.seller):
            self.as_user(user)
            self.assertEqual(self.client.get(reverse("role-list")).status_code, 403)
            res = self.client.patch(
                self.role_url(Roles.SATYJY), {"access": {"cashRegister": True}}, format="json"
            )
            self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_baslyk_role_cannot_be_weakened(self):
        self.as_user(self.boss)
        for data in ({"is_enabled": False}, {"access": {}}, {"name": "X"}, {"panel": "HR"}):
            res = self.client.patch(self.role_url(Roles.BASLYK), data, format="json")
            self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST, data)
        self.assertEqual(self.client.delete(self.role_url(Roles.BASLYK)).status_code, 400)

    def test_custom_role_lifecycle(self):
        self.as_user(self.boss)
        url = reverse("role-list")
        for bad in ({"access": {"nope": True}}, {"access": {"cashRegister": "yes"}}, {"panel": "BOSS"}):
            res = self.client.post(url, {"name": "Bad", **bad}, format="json")
            self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST, bad)

        res = self.client.post(
            url, {"name": "Senior", "panel": "SATYJY", "access": {"salesOrders": True}}, format="json"
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED, res.data)
        self.assertEqual(set(res.data["access"]), set(AccessKey.values))
        detail = reverse("role-detail", kwargs={"pk": res.data["id"]})
        self.seller.roles.add(res.data["id"])
        self.assertEqual(self.client.delete(detail).status_code, 400)
        self.seller.roles.remove(res.data["id"])
        self.assertEqual(self.client.delete(detail).status_code, 204)

    def test_partial_access_update_keeps_other_switches(self):
        res = self.set_role(Roles.SATYJY, access={"exportExcelPdf": True})
        self.assertTrue(res.data["access"]["exportExcelPdf"])
        self.assertTrue(res.data["access"]["salesOrders"])

    def test_defaults_never_open_payroll(self):
        for role in Role.objects.exclude(name=Roles.BASLYK):
            self.assertFalse((role.access or {}).get("accountingPayroll"), role.name)


class FinanceProtectionTests(Base):
    def patch_staff(self, staff, data):
        return self.client.patch(
            reverse("staff-detail", kwargs={"pk": staff.pk}), data, format="json"
        )

    def test_hr_cannot_hand_out_finance_roles(self):
        custom = Role.objects.create(name="Custom cash", access={"cashRegister": True})
        self.as_user(self.hr)
        roles = [Role.objects.get(name=n) for n in (Roles.KASSIR, Roles.BASH_BUGALTER)] + [custom]
        for role in roles:
            with self.subTest(role=role.name):
                self.assertEqual(self.patch_staff(self.hr, {"role_ids": [role.pk]}).status_code, 400)
                res = self.client.post(
                    reverse("staff-list"), {"username": "z", "role_ids": [role.pk]}, format="json"
                )
                self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_hr_cannot_take_over_finance_accounts(self):
        self.as_user(self.hr)
        reset = reverse("staff-reset-password", kwargs={"pk": self.cashier.pk})
        self.assertEqual(self.client.post(reset, {}, format="json").status_code, 403)
        self.assertEqual(self.patch_staff(self.cashier, {"password": "Hijack12345!"}).status_code, 400)
        self.cashier.refresh_from_db()
        self.assertTrue(self.cashier.check_password(PASSWORD))
        # Ordinary edits by HR keep working, even when the unchanged role is sent along
        kassir = Role.objects.get(name=Roles.KASSIR)
        res = self.patch_staff(self.cashier, {"first_name": "Ayna", "role_ids": [kassir.pk]})
        self.assertEqual(res.status_code, status.HTTP_200_OK)

    def test_personal_finance_switch_also_protects_the_account(self):
        self.seller.access_override = {"cashRegister": True}
        self.seller.save()
        self.as_user(self.hr)
        reset = reverse("staff-reset-password", kwargs={"pk": self.seller.pk})
        self.assertEqual(self.client.post(reset, {}, format="json").status_code, 403)

    def test_only_baslyk_sets_personal_switches(self):
        url = reverse("staff-permissions", kwargs={"pk": self.hr.pk})
        self.as_user(self.hr)
        self.assertEqual(
            self.client.patch(url, {"access": {"cashRegister": True}}, format="json").status_code, 403
        )
        self.as_user(self.boss)
        res = self.client.patch(url, {"access": {"cashRegister": True}}, format="json")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertTrue(res.data["access"]["cashRegister"])
        self.assertFalse(res.data["access"]["createEdit"])  # an override replaces the role
        res = self.client.patch(url, {"access": None}, format="json")
        self.assertTrue(res.data["access"]["createEdit"])
        self.assertEqual(self.client.patch(url, {}, format="json").status_code, 400)


class SwitchEnforcementTests(Base):
    """Turning a switch off must block the API itself, not only hide a button."""

    def setUp(self):
        super().setUp()
        self.lead = Lead.objects.create(name="Aman", assigned_to=self.seller, created_by=self.seller)
        self.delivery = Delivery.objects.create(tiger_invoice_ref=1, created_by=self.seller)
        self.leads = reverse("lead-list")
        self.lead_url = reverse("lead-detail", kwargs={"pk": self.lead.pk})
        self.delivery_url = reverse("delivery-detail", kwargs={"pk": self.delivery.pk})

    def reload(self, user):
        self.as_user(Staff.objects.get(pk=user.pk))

    def test_sales_switch(self):
        invoices = reverse("crm-tiger-invoices")
        self.reload(self.seller)
        with patch("api.v1.crm.views.get_recent_sales_invoices", return_value=[]):
            self.assertEqual(self.client.get(invoices).status_code, 200)
        self.assertEqual(self.client.get(self.leads).status_code, 200)

        self.set_role(Roles.SATYJY, access={"salesOrders": False})
        self.reload(self.seller)
        self.assertEqual(self.client.get(invoices).status_code, 403)
        self.assertEqual(self.client.get(self.leads).status_code, 403)
        res = self.client.post(reverse("delivery-list"), {"tiger_invoice_ref": 2}, format="json")
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_sales_switch_also_limits_the_commercial_director(self):
        director = make_staff("director", Roles.KOMMERSIAL_DIREKTOR)
        self.reload(director)
        self.assertEqual(len(self.client.get(self.leads).data), 1)
        self.set_role(Roles.KOMMERSIAL_DIREKTOR, access={"salesOrders": False})
        self.reload(director)
        self.assertEqual(self.client.get(self.leads).status_code, 403)
        self.assertEqual(len(self.client.get(reverse("delivery-list")).data), 0)

    def test_create_edit_switch(self):
        self.reload(self.seller)
        self.assertEqual(self.client.patch(self.lead_url, {"notes": "a"}, format="json").status_code, 200)
        self.set_role(Roles.SATYJY, access={"createEdit": False})
        self.reload(self.seller)
        self.assertEqual(self.client.get(self.leads).status_code, 200)
        for res in (
            self.client.post(self.leads, {"name": "New"}, format="json"),
            self.client.patch(self.lead_url, {"notes": "b"}, format="json"),
            self.client.patch(self.delivery_url, {"note": "b"}, format="json"),
        ):
            self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_delete_switch(self):
        task = Task.objects.create(title="T", created_by=self.seller)
        urls = (self.lead_url, self.delivery_url, reverse("task-detail", kwargs={"pk": task.pk}))
        self.reload(self.seller)
        for url in urls:
            self.assertEqual(self.client.delete(url).status_code, 403, url)
        self.set_role(Roles.SATYJY, access={"deleteData": True})
        self.reload(self.seller)
        for url in urls:
            self.assertEqual(self.client.delete(url).status_code, 204, url)

    def test_driver_still_delivers_with_every_switch_off(self):
        driver = make_staff("driver", Roles.SURUJI)
        self.delivery.assigned_staff.add(driver)
        self.set_role(Roles.SURUJI, access={"createEdit": False})
        self.reload(driver)
        pickup = reverse("delivery-pickup", kwargs={"pk": self.delivery.pk})
        self.assertEqual(self.client.post(pickup).status_code, 200)

    def test_permission_code_still_grants_access(self):
        self.cashier.user_permissions.add(Permission.objects.get(codename="view_lead"))
        self.reload(self.cashier)
        self.assertEqual(self.client.get(self.leads).status_code, 200)
