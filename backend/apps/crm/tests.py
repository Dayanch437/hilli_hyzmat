from decimal import Decimal

from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from crm.enums import OrderStatus
from users.enums import Roles
from users.models import Role, Staff


class CrmApiTests(APITestCase):
    def setUp(self):
        self.satyjy_role, _ = Role.objects.get_or_create(name=Roles.SATYJY)
        self.tiger_role, _ = Role.objects.get_or_create(name=Roles.OPERATOR_TIGER)
        self.driver_role, _ = Role.objects.get_or_create(name=Roles.SURUJI)

        self.seller = Staff.objects.create_user(username="seller_crm", password="Password123!")
        self.seller.roles.add(self.satyjy_role)

        self.other_seller = Staff.objects.create_user(username="seller_other", password="Password123!")
        self.other_seller.roles.add(self.satyjy_role)

        self.operator = Staff.objects.create_user(username="op_tiger", password="Password123!")
        self.operator.roles.add(self.tiger_role)

        self.driver = Staff.objects.create_user(username="driver_crm", password="Password123!")
        self.driver.roles.add(self.driver_role)

    def test_lead_scoping_and_order_workflow(self):
        # Seller creates a lead; other_seller cannot see it
        self.client.force_authenticate(user=self.seller)
        lead_res = self.client.post(
            reverse("lead-list"),
            {"name": "Aman Client", "phone": "+99365001122", "source": "instagram"},
            format="json",
        )
        self.assertEqual(lead_res.status_code, status.HTTP_201_CREATED)

        self.client.force_authenticate(user=self.other_seller)
        self.assertEqual(len(self.client.get(reverse("lead-list")).data), 0)

        # Seller creates a draft order with nested items
        self.client.force_authenticate(user=self.seller)
        order_res = self.client.post(
            reverse("order-list"),
            {
                "customer_name": "SAYLAN KOFE",
                "tiger_client_code": "120.01.TMT.0001",
                "warehouse_nr": 2,
                "delivery_staff_ids": [self.driver.id],
                "items": [
                    {"item_code": "153.A01.000001", "item_name": "Item A", "quantity": "2.000", "unit_price": "100.00"},
                    {"item_code": "153.A01.000002", "item_name": "Item B", "quantity": "3.000", "unit_price": "50.00"},
                ],
            },
            format="json",
        )
        self.assertEqual(order_res.status_code, status.HTTP_201_CREATED)
        order_id = order_res.data["id"]
        self.assertEqual(Decimal(order_res.data["total_amount"]), Decimal("350.00"))

        # Seller submits order to Operator Tiger
        sub_res = self.client.post(reverse("order-submit", kwargs={"pk": order_id}))
        self.assertEqual(sub_res.status_code, status.HTTP_200_OK)
        self.assertEqual(sub_res.data["status"], OrderStatus.PENDING_TIGER)

        # Seller cannot mark entered in Logo Tiger
        self.assertEqual(
            self.client.post(
                reverse("order-mark-entered", kwargs={"pk": order_id}),
                {"tiger_invoice_no": "INV-001"},
                format="json",
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Operator Tiger marks entered -> moves to IN_DELIVERY since driver assigned
        self.client.force_authenticate(user=self.operator)
        ent_res = self.client.post(
            reverse("order-mark-entered", kwargs={"pk": order_id}),
            {"tiger_invoice_no": "INV-2026-001"},
            format="json",
        )
        self.assertEqual(ent_res.status_code, status.HTTP_200_OK)
        self.assertEqual(ent_res.data["status"], OrderStatus.IN_DELIVERY)
        self.assertEqual(ent_res.data["tiger_invoice_no"], "INV-2026-001")

        # Assigned driver delivers the order
        self.client.force_authenticate(user=self.driver)
        deliv_res = self.client.post(reverse("order-deliver", kwargs={"pk": order_id}))
        self.assertEqual(deliv_res.status_code, status.HTTP_200_OK)
        self.assertEqual(deliv_res.data["status"], OrderStatus.DELIVERED)
