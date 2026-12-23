import uuid
from decimal import Decimal

from django.conf import settings
from django.db import models
from django.utils import timezone

from utils.models import BaseModel
from .enums import Currency, LeadSource, LeadStage, OrderStatus


class Lead(BaseModel):
    name = models.CharField(max_length=255)
    phone = models.CharField(max_length=50, blank=True)
    company_name = models.CharField(max_length=255, blank=True)
    source = models.CharField(
        max_length=20,
        choices=LeadSource.choices,
        default=LeadSource.PHONE,
    )
    stage = models.CharField(
        max_length=20,
        choices=LeadStage.choices,
        default=LeadStage.NEW,
        db_index=True,
    )
    tiger_client_ref = models.IntegerField(null=True, blank=True)
    tiger_client_code = models.CharField(max_length=64, blank=True)
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="leads",
    )
    notes = models.TextField(blank=True)
    next_follow_up = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.name} ({self.stage})"


class Order(BaseModel):
    order_number = models.CharField(max_length=40, unique=True, blank=True)
    customer_name = models.CharField(max_length=255)
    customer_phone = models.CharField(max_length=50, blank=True)
    tiger_client_ref = models.IntegerField(null=True, blank=True)
    tiger_client_code = models.CharField(max_length=64, blank=True)
    warehouse_nr = models.IntegerField(default=0)
    currency = models.CharField(
        max_length=10,
        choices=Currency.choices,
        default=Currency.TMT,
    )
    status = models.CharField(
        max_length=25,
        choices=OrderStatus.choices,
        default=OrderStatus.DRAFT,
        db_index=True,
    )
    tiger_invoice_no = models.CharField(max_length=64, blank=True)
    salesperson = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="sales_orders",
    )
    delivery_staff = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        blank=True,
        related_name="delivery_orders",
    )
    delivery_address = models.TextField(blank=True)
    note = models.TextField(blank=True)
    total_amount = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))

    class Meta:
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if not self.order_number:
            stamp = timezone.localdate().strftime("%Y%m%d")
            self.order_number = f"ORD-{stamp}-{uuid.uuid4().hex[:6].upper()}"
        super().save(*args, **kwargs)

    def recalculate_total(self):
        total = sum((item.line_total for item in self.items.all()), Decimal("0.00"))
        self.total_amount = total
        self.save(update_fields=["total_amount", "updated_at"])

    def __str__(self):
        return f"{self.order_number} - {self.customer_name}"


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    tiger_item_ref = models.IntegerField(null=True, blank=True)
    item_code = models.CharField(max_length=64, blank=True)
    item_name = models.CharField(max_length=255)
    quantity = models.DecimalField(max_digits=12, decimal_places=3, default=Decimal("1.000"))
    unit = models.CharField(max_length=32, default="SANY")
    unit_price = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    line_total = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))

    class Meta:
        ordering = ["id"]

    def save(self, *args, **kwargs):
        self.line_total = (Decimal(self.quantity) * Decimal(self.unit_price)).quantize(Decimal("0.01"))
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.item_name} x {self.quantity}"
