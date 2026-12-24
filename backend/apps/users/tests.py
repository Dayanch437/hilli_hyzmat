from types import SimpleNamespace

from django.contrib.auth.models import Permission
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from api.v1.common.permissions import HasModulePermission, IsOwnerOrManager
from hr.models import Task
from users.enums import Roles
from users.models import Role, Staff


class AuthEndpointsTests(APITestCase):
    def setUp(self):
        self.role, _ = Role.objects.get_or_create(name=Roles.SURUJI)
        self.user = Staff.objects.create_user(
            username="driver_auth",
            email="driver@example.com",
            password="OldPassword123!",
            first_name="Aman",
            last_name="Berdiyev",
        )
        self.user.roles.add(self.role)

    def test_full_auth_lifecycle(self):
        login_res = self.client.post(
            reverse("auth-login"),
            {"username": "driver_auth", "password": "OldPassword123!"},
            format="json",
        )
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)
        self.assertIn("access", login_res.data)
        self.assertIn("refresh", login_res.data)
        self.assertEqual(login_res.data["user"]["username"], "driver_auth")
        self.assertEqual(login_res.data["user"]["roles"], [Roles.SURUJI])
        self.assertEqual(login_res.data["user"]["permissions"], [])

        access = login_res.data["access"]
        refresh = login_res.data["refresh"]

        unauth_res = self.client.get(reverse("auth-me"))
        self.assertEqual(unauth_res.status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        me_res = self.client.get(reverse("auth-me"))
        self.assertEqual(me_res.status_code, status.HTTP_200_OK)
        self.assertEqual(me_res.data["username"], "driver_auth")

        pw_res = self.client.post(
            reverse("auth-change-password"),
            {"old_password": "OldPassword123!", "new_password": "NewPassword456!"},
            format="json",
        )
        self.assertEqual(pw_res.status_code, status.HTTP_200_OK)

        refresh_res = self.client.post(
            reverse("auth-refresh"),
            {"refresh": refresh},
            format="json",
        )
        self.assertEqual(refresh_res.status_code, status.HTTP_200_OK)
        new_refresh = refresh_res.data["refresh"]

        logout_res = self.client.post(
            reverse("auth-logout"),
            {"refresh": new_refresh},
            format="json",
        )
        self.assertEqual(logout_res.status_code, status.HTTP_200_OK)

        reuse_res = self.client.post(
            reverse("auth-refresh"),
            {"refresh": new_refresh},
            format="json",
        )
        self.assertEqual(reuse_res.status_code, status.HTTP_401_UNAUTHORIZED)


class PermissionsAndBaslykTests(APITestCase):
    def setUp(self):
        self.baslyk_role, _ = Role.objects.get_or_create(name=Roles.BASLYK)
        self.satyjy_role, _ = Role.objects.get_or_create(name=Roles.SATYJY)

        self.baslyk = Staff.objects.create_user(
            username="boss", password="Password123!"
        )
        self.baslyk.roles.add(self.baslyk_role)

        self.satyjy = Staff.objects.create_user(
            username="seller", password="Password123!"
        )
        self.satyjy.roles.add(self.satyjy_role)

        self.other = Staff.objects.create_user(
            username="other_staff", password="Password123!"
        )

    def test_only_baslyk_can_manage_permissions(self):
        self.client.force_authenticate(user=self.satyjy)
        res = self.client.get(reverse("permission-list"))
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        res = self.client.patch(
            reverse("staff-permissions", kwargs={"pk": self.satyjy.pk}),
            {"permissions": ["hr.view_task"]},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_baslyk_grants_role_and_user_permissions(self):
        self.client.force_authenticate(user=self.baslyk)

        # Grant hr.view_task to Satyjy role
        role_res = self.client.patch(
            reverse("role-detail", kwargs={"pk": self.satyjy_role.pk}),
            {"permissions": ["hr.view_task"]},
            format="json",
        )
        self.assertEqual(role_res.status_code, status.HTTP_200_OK)
        self.assertEqual(role_res.data["permission_codes"], ["hr.view_task"])

        # Grant attendance.view_attendance directly to seller user
        staff_res = self.client.patch(
            reverse("staff-permissions", kwargs={"pk": self.satyjy.pk}),
            {"permissions": ["attendance.view_attendance"]},
            format="json",
        )
        self.assertEqual(staff_res.status_code, status.HTTP_200_OK)
        self.assertEqual(
            staff_res.data["permissions"],
            ["attendance.view_attendance", "hr.view_task"],
        )

        # Verify HasModulePermission honors both role and direct user permissions
        perm = HasModulePermission()
        view = SimpleNamespace(required_permissions={"GET": ["hr.view_task"]})
        self.assertTrue(perm.has_permission(SimpleNamespace(user=self.satyjy, method="GET"), view))
        self.assertFalse(perm.has_permission(SimpleNamespace(user=self.other, method="GET"), view))

    def test_object_level_permission(self):
        task = Task.objects.create(title="Deliver", created_by=self.other)
        task.assigned_to.add(self.satyjy)

        obj_perm = IsOwnerOrManager()
        view = SimpleNamespace(manager_permissions=("hr.change_task",))

        # Assignee and creator pass; unrelated user fails; Baslyk passes
        self.assertTrue(obj_perm.has_object_permission(SimpleNamespace(user=self.satyjy), view, task))
        self.assertTrue(obj_perm.has_object_permission(SimpleNamespace(user=self.other), view, task))
        self.assertTrue(obj_perm.has_object_permission(SimpleNamespace(user=self.baslyk), view, task))

        outsider = Staff.objects.create_user(username="outsider", password="Password123!")
        self.assertFalse(obj_perm.has_object_permission(SimpleNamespace(user=outsider), view, task))


class StaffCrudTests(APITestCase):
    def setUp(self):
        self.hr_role, _ = Role.objects.get_or_create(name=Roles.ISGARLER_BOLUMI)
        self.driver_role, _ = Role.objects.get_or_create(name=Roles.SURUJI)

        self.hr_user = Staff.objects.create_user(username="hr_maya", password="Password123!")
        self.hr_user.roles.add(self.hr_role)

        self.driver = Staff.objects.create_user(username="driver_1", password="Password123!")
        self.driver.roles.add(self.driver_role)

    def test_staff_crud_and_permissions(self):
        # Regular driver cannot access staff management
        self.client.force_authenticate(user=self.driver)
        self.assertEqual(self.client.get(reverse("staff-list")).status_code, status.HTTP_403_FORBIDDEN)

        # HR can create, search, update, reset-password, and deactivate staff
        self.client.force_authenticate(user=self.hr_user)
        create_res = self.client.post(
            reverse("staff-list"),
            {
                "username": "new_driver",
                "password": "StrongPassword123!",
                "first_name": "Derya",
                "phone_number": "+99365000001",
                "role_ids": [self.driver_role.id],
                "tiger_account_code": "335.TMT.0094",
            },
            format="json",
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        staff_id = create_res.data["id"]
        self.assertEqual(create_res.data["roles"], [Roles.SURUJI])

        list_res = self.client.get(reverse("staff-list"), {"search": "Derya"})
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_res.data), 1)

        reset_res = self.client.post(
            reverse("staff-reset-password", kwargs={"pk": staff_id}),
            {"new_password": "ResetPassword456!"},
            format="json",
        )
        self.assertEqual(reset_res.status_code, status.HTTP_200_OK)

        del_res = self.client.delete(reverse("staff-detail", kwargs={"pk": staff_id}))
        self.assertEqual(del_res.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Staff.objects.get(pk=staff_id).is_active)

    def _patch_staff(self, staff, data):
        return self.client.patch(
            reverse("staff-detail", kwargs={"pk": staff.pk}), data, format="json"
        )

    def test_non_baslyk_cannot_grant_baslyk_role_or_admin_access(self):
        baslyk_role, _ = Role.objects.get_or_create(name=Roles.BASLYK)
        manager = Staff.objects.create_user(username="staff_manager", password="Password123!")
        manager.user_permissions.add(
            *Permission.objects.filter(
                content_type__app_label="users", codename__in=["add_staff", "change_staff"]
            )
        )

        for actor in (self.hr_user, manager):
            with self.subTest(actor=actor.username):
                self.client.force_authenticate(user=actor)
                for data in ({"role_ids": [baslyk_role.id]}, {"is_staff": True}):
                    res = self._patch_staff(actor, data)
                    self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
                    res = self.client.post(
                        reverse("staff-list"),
                        {"username": "sneaky", "password": "StrongPassword123!", **data},
                        format="json",
                    )
                    self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
                actor.refresh_from_db()
                self.assertFalse(actor.is_baslyk)
                self.assertFalse(actor.is_staff)
        self.assertFalse(Staff.objects.filter(username="sneaky").exists())

        # Ordinary edits still work, including sending an unchanged is_staff value
        self.client.force_authenticate(user=self.hr_user)
        res = self._patch_staff(self.driver, {"first_name": "Aman", "is_staff": False})
        self.assertEqual(res.status_code, status.HTTP_200_OK)

    def test_only_baslyk_can_modify_baslyk_accounts(self):
        baslyk_role, _ = Role.objects.get_or_create(name=Roles.BASLYK)
        boss = Staff.objects.create_user(username="boss_role", password="Password123!")
        boss.roles.add(baslyk_role)
        root = Staff.objects.create_superuser(username="boss_super", password="Password123!")

        self.client.force_authenticate(user=self.hr_user)
        for target in (boss, root):
            with self.subTest(target=target.username):
                detail = reverse("staff-detail", kwargs={"pk": target.pk})
                reset = reverse("staff-reset-password", kwargs={"pk": target.pk})
                self.assertEqual(self.client.get(detail).status_code, status.HTTP_200_OK)
                responses = (
                    self._patch_staff(target, {"password": "Hijacked12345!"}),
                    self._patch_staff(target, {"role_ids": []}),
                    self.client.post(reset, {"new_password": "Hijacked12345!"}, format="json"),
                    self.client.delete(detail),
                )
                for res in responses:
                    self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)
                target.refresh_from_db()
                self.assertTrue(target.is_active)
                self.assertTrue(target.is_baslyk)
                self.assertTrue(target.check_password("Password123!"))

        # Baslyk keeps full control, including granting the Baslyk role
        self.client.force_authenticate(user=boss)
        res = self._patch_staff(self.driver, {"role_ids": [baslyk_role.id], "is_staff": True})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["roles"], [Roles.BASLYK])
        res = self.client.post(
            reverse("staff-reset-password", kwargs={"pk": root.pk}),
            {"new_password": "ResetPassword456!"},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
