from unittest.mock import patch

from django.contrib.auth.models import Permission
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from crm.enums import DeliveryStatus
from crm.models import Delivery
from users.enums import Roles
from users.models import Role, Staff

MOCK_INVOICE_DETAIL = {
    "invoice_ref": 9001,
    "fiche_no": "INV-2026-9001",
    "date": "2026-12-21",
    "trcode": 7,
    "branch_nr": 0,
    "branch_name": "Merkez",
    "client_ref": 12,
    "client_code": "120.02.TMT.1308",
    "client_name": "RESUL SHAT M",
    "client_phone": "+99365207515",
    "client_address": "Ashgabat",
    "net_total": 1300.0,
    "items": [
        {
            "line_no": 1,
            "item_code": "153.A01.000001",
            "item_name": "LUXURY DIWAN MATA",
            "quantity": 2.0,
            "unit": "M",
            "price": 650.0,
            "line_net": 1300.0,
            "warehouse_nr": 2,
            "warehouse_name": "MAG-HILLI HYZMAT",
        }
    ],
}


class CrmApiTests(APITestCase):
    def setUp(self):
        self.satyjy_role, _ = Role.objects.get_or_create(name=Roles.SATYJY)
        self.driver_role, _ = Role.objects.get_or_create(name=Roles.SURUJI)

        self.seller = Staff.objects.create_user(username="seller_crm", password="Password123!")
        self.seller.roles.add(self.satyjy_role)

        self.other_seller = Staff.objects.create_user(username="seller_other", password="Password123!")
        self.other_seller.roles.add(self.satyjy_role)

        self.driver = Staff.objects.create_user(username="driver_crm", password="Password123!")
        self.driver.roles.add(self.driver_role)

        self.other_driver = Staff.objects.create_user(username="driver_other", password="Password123!")
        self.other_driver.roles.add(self.driver_role)

    def test_lead_scoping(self):
        self.client.force_authenticate(user=self.seller)
        lead_res = self.client.post(
            reverse("lead-list"),
            {"name": "Aman Client", "phone": "+99365001122", "source": "instagram"},
            format="json",
        )
        self.assertEqual(lead_res.status_code, status.HTTP_201_CREATED)

        self.client.force_authenticate(user=self.other_seller)
        self.assertEqual(len(self.client.get(reverse("lead-list")).data), 0)

    def test_zero_double_entry_delivery_workflow(self):
        # Driver cannot browse all Logo Tiger invoices
        self.client.force_authenticate(user=self.driver)
        self.assertEqual(
            self.client.get(reverse("crm-tiger-invoices")).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Satyjy dispatches delivery directly from a Logo Tiger invoice_ref (auto-fills customer & fiche)
        self.client.force_authenticate(user=self.seller)
        with patch("api.v1.crm.views.get_sales_invoice_detail", return_value=MOCK_INVOICE_DETAIL):
            create_res = self.client.post(
                reverse("delivery-list"),
                {
                    "tiger_invoice_ref": 9001,
                    "assigned_staff_ids": [self.driver.id],
                    "note": "Call 15 min before arrival",
                },
                format="json",
            )
            self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
            delivery_id = create_res.data["id"]
            self.assertEqual(create_res.data["tiger_fiche_no"], "INV-2026-9001")
            self.assertEqual(create_res.data["customer_name"], "RESUL SHAT M")
            self.assertEqual(create_res.data["warehouse_nr"], 2)

            # Duplicate active delivery for same invoice is rejected with 400
            dup_res = self.client.post(
                reverse("delivery-list"),
                {"tiger_invoice_ref": 9001},
                format="json",
            )
            self.assertEqual(dup_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Listing Tiger invoices annotates delivery_id and delivery_status
        inv_copy = {k: v for k, v in MOCK_INVOICE_DETAIL.items() if k != "items"}
        with patch("api.v1.crm.views.get_recent_sales_invoices", return_value=[inv_copy]):
            list_res = self.client.get(reverse("crm-tiger-invoices"))
            self.assertEqual(list_res.status_code, status.HTTP_200_OK)
            self.assertEqual(list_res.data["results"][0]["delivery_id"], delivery_id)
            self.assertEqual(list_res.data["results"][0]["delivery_status"], DeliveryStatus.PENDING)

        # Unassigned driver cannot see the delivery
        self.client.force_authenticate(user=self.other_driver)
        self.assertEqual(len(self.client.get(reverse("delivery-list")).data), 0)

        # Assigned driver views detail with live Logo items, picks up, and delivers
        self.client.force_authenticate(user=self.driver)
        with patch("api.v1.crm.views.get_sales_invoice_detail", return_value=MOCK_INVOICE_DETAIL):
            detail_res = self.client.get(reverse("delivery-detail", kwargs={"pk": delivery_id}))
            self.assertEqual(detail_res.status_code, status.HTTP_200_OK)
            self.assertEqual(len(detail_res.data["items"]), 1)
            self.assertEqual(detail_res.data["items"][0]["item_name"], "LUXURY DIWAN MATA")

        pickup_res = self.client.post(reverse("delivery-pickup", kwargs={"pk": delivery_id}))
        self.assertEqual(pickup_res.status_code, status.HTTP_200_OK)
        self.assertEqual(pickup_res.data["status"], DeliveryStatus.PICKED_UP)
        self.assertIsNotNone(pickup_res.data["picked_up_at"])

        deliver_res = self.client.post(reverse("delivery-deliver", kwargs={"pk": delivery_id}))
        self.assertEqual(deliver_res.status_code, status.HTTP_200_OK)
        self.assertEqual(deliver_res.data["status"], DeliveryStatus.DELIVERED)
        self.assertIsNotNone(deliver_res.data["delivered_at"])

    def test_only_dispatchers_can_create_deliveries(self):
        viewer = Staff.objects.create_user(username="crm_viewer", password="Password123!")
        viewer.user_permissions.add(Permission.objects.get(codename="view_delivery"))
        dispatcher = Staff.objects.create_user(username="crm_dispatcher", password="Password123!")
        dispatcher.user_permissions.add(Permission.objects.get(codename="add_delivery"))

        with patch(
            "api.v1.crm.views.get_sales_invoice_detail", return_value=MOCK_INVOICE_DETAIL
        ) as tiger:
            for user in (self.driver, viewer):
                with self.subTest(user=user.username):
                    self.client.force_authenticate(user=user)
                    res = self.client.post(
                        reverse("delivery-list"), {"tiger_invoice_ref": 9001}, format="json"
                    )
                    self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)
            tiger.assert_not_called()
            self.assertFalse(Delivery.objects.exists())

            self.client.force_authenticate(user=dispatcher)
            res = self.client.post(
                reverse("delivery-list"), {"tiger_invoice_ref": 9001}, format="json"
            )
            self.assertEqual(res.status_code, status.HTTP_201_CREATED)

    def test_delivery_invoice_ref_is_immutable(self):
        delivery = Delivery.objects.create(tiger_invoice_ref=9001, created_by=self.seller)
        delivery.assigned_staff.add(self.driver)
        url = reverse("delivery-detail", kwargs={"pk": delivery.pk})

        self.client.force_authenticate(user=self.driver)
        res = self.client.patch(url, {"tiger_invoice_ref": 9002}, format="json")
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        delivery.refresh_from_db()
        self.assertEqual(delivery.tiger_invoice_ref, 9001)

        # Unchanged value alongside a normal edit is fine
        res = self.client.patch(url, {"tiger_invoice_ref": 9001, "note": "Gate 2"}, format="json")
        self.assertEqual(res.status_code, status.HTTP_200_OK)

    def test_only_assigned_driver_or_manager_can_move_delivery(self):
        delivery = Delivery.objects.create(tiger_invoice_ref=9001, created_by=self.seller)
        delivery.assigned_staff.add(self.driver)
        manager = Staff.objects.create_user(username="crm_manager", password="Password123!")
        manager.roles.add(Role.objects.get(name=Roles.KOMMERSIAL_DIREKTOR))

        pickup = reverse("delivery-pickup", kwargs={"pk": delivery.pk})
        deliver = reverse("delivery-deliver", kwargs={"pk": delivery.pk})

        # Unassigned drivers do not see the delivery; its creator sees it but cannot move it.
        # A creator who also holds a driver role still needs to be assigned.
        self.seller.roles.add(self.driver_role)
        for user, expected in (
            (self.other_driver, status.HTTP_404_NOT_FOUND),
            (self.seller, status.HTTP_403_FORBIDDEN),
        ):
            self.client.force_authenticate(user=user)
            for url in (pickup, deliver):
                self.assertEqual(self.client.post(url).status_code, expected)

        self.client.force_authenticate(user=self.driver)
        self.assertEqual(self.client.post(pickup).status_code, status.HTTP_200_OK)
        self.client.force_authenticate(user=manager)
        self.assertEqual(self.client.post(deliver).status_code, status.HTTP_200_OK)
