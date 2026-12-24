from datetime import datetime, timezone
from unittest.mock import patch

from django.contrib.auth.models import Permission
from django.test import SimpleTestCase
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from tiger.client import TigerConnectionError
from tiger.services.common import default_date_range
from users.enums import Roles
from users.models import Role, Staff


class TigerApiPermissionTests(APITestCase):
    def setUp(self):
        self.baslyk_role, _ = Role.objects.get_or_create(name=Roles.BASLYK)
        self.satyjy_role, _ = Role.objects.get_or_create(name=Roles.SATYJY)

        self.baslyk = Staff.objects.create_user(username="tiger_boss", password="Password123!")
        self.baslyk.roles.add(self.baslyk_role)

        self.satyjy = Staff.objects.create_user(username="tiger_seller", password="Password123!")
        self.satyjy.roles.add(self.satyjy_role)

    def test_tiger_dashboard_restricted_to_baslyk_only(self):
        # Even if a non-Baslyk user has a tiger.* permission, dashboard endpoints stay Baslyk-only
        perm = Permission.objects.get(content_type__app_label="tiger", codename="view_stock")
        self.satyjy_role.permissions.add(perm)

        self.client.force_authenticate(user=self.satyjy)
        for url_name in ("tiger-cashflow", "tiger-sales", "tiger-stock", "tiger-clients", "tiger-alerts", "tiger-staff"):
            res = self.client.get(reverse(url_name))
            self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.baslyk)
        with patch("api.v1.tiger.views.get_stock_list", return_value={"results": [], "count": 0}):
            res = self.client.get(reverse("tiger-stock"))
            self.assertEqual(res.status_code, status.HTTP_200_OK)

        with patch("api.v1.tiger.views.get_tiger_staff", return_value={"results": [], "salespeople": [], "count": 0}):
            res = self.client.get(reverse("tiger-staff"), {"active_days": "60"})
            self.assertEqual(res.status_code, status.HTTP_200_OK)

        with patch("api.v1.tiger.views.get_tiger_staff_ledger", return_value=None):
            res = self.client.get(reverse("tiger-staff-ledger", kwargs={"account_code": "335.TMT.9999"}))
            self.assertEqual(res.status_code, status.HTTP_404_NOT_FOUND)

    def test_baslyk_access_and_503_on_db_down(self):
        self.client.force_authenticate(user=self.baslyk)
        with patch(
            "api.v1.tiger.views.get_cashflow_dashboard",
            side_effect=TigerConnectionError("connection refused"),
        ):
            res = self.client.get(reverse("tiger-cashflow"))
            self.assertEqual(res.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)

    def test_invalid_query_params_return_400(self):
        self.client.force_authenticate(user=self.baslyk)
        res = self.client.get(reverse("tiger-cashflow"), {"date_from": "not-a-date"})
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

        res = self.client.get(reverse("tiger-clients"), {"type": "invalid"})
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)


class DefaultDateRangeTests(SimpleTestCase):
    def test_today_uses_turkmenistan_time(self):
        # 21:00 UTC on 24 Dec is already 02:00 on 25 Dec in Ashgabat (UTC+5)
        now = datetime(2026, 12, 24, 21, 0, tzinfo=timezone.utc)
        with patch("django.utils.timezone.now", return_value=now):
            self.assertEqual(default_date_range(None, None), ("2026-11-25", "2026-12-25"))
            self.assertEqual(
                default_date_range("2026-01-01", "2026-01-31"), ("2026-01-01", "2026-01-31")
            )
