"""
Buying materials inside the country: request -> order -> approval -> goods and payment.
Imports from factories abroad are in the logistics app.
"""

import re
from decimal import Decimal

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone

from crm.models import FinanceEntry, StockMovement
from utils.files import private_storage


def amount(**extra):
    return models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(0)], **extra
    )


def person(**extra):
    return models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+", **extra
    )


def first_number(text: str) -> Decimal | None:
    """The app writes quantities as text: "120 list", "1 250,5 metr", "58 guty (2 kem)"."""
    match = re.search(r"\d+(?:[ \u00a0]\d{3})*(?:[.,]\d+)?", text or "")
    if match is None:
        return None
    return Decimal(re.sub(r"[ \u00a0]", "", match[0]).replace(",", "."))


class Coded(models.Model):
    """People see TL-2026-44; `prefix` belongs to the subclass."""

    prefix = ""
    created_by = person()
    created_at = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        abstract = True
        ordering = ["-created_at", "-id"]

    @property
    def code(self) -> str:
        return f"{self.prefix}-{timezone.localtime(self.created_at).year}-{self.pk}"

    def __str__(self):
        return self.code


class PurchaseSettings(models.Model):
    """
    One row for the company. `max_order_limit` has no effect: Baslyk approves every order.
    It is kept because the app shows it and the owner may bring it back.
    """

    max_order_limit = amount(default=Decimal(50000))
    min_quotes = models.PositiveSmallIntegerField(default=3)
    price_check_days = models.PositiveSmallIntegerField(default=30)
    merge_window = models.CharField(max_length=10, default="24h")
    urgent_rule = models.CharField(max_length=20, default="below_limit")
    updated_by = person(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = "purchase settings"

    @classmethod
    def current(cls) -> "PurchaseSettings":
        return cls.objects.get_or_create(pk=1)[0]


class Supplier(models.Model):
    class Category(models.TextChoices):
        MDF = "mdf", "MDF & Agaç"
        HARDWARE = "hardware", "Furnitura & Aýna"
        FABRIC = "fabric_pack", "Mata & Gaplama"

    name = models.CharField(max_length=255, unique=True)
    category = models.CharField(max_length=20, choices=Category.choices)
    city = models.CharField(max_length=100, blank=True)
    contact_person = models.CharField(max_length=255, blank=True)
    contact_phone = models.CharField(max_length=50, blank=True)
    product = models.CharField(max_length=255, blank=True)
    sku = models.CharField(max_length=64, blank=True, db_index=True)
    unit_price = amount(null=True, blank=True)
    unit = models.CharField(max_length=30, blank=True)
    delivery_time = models.CharField(max_length=100, blank=True)
    payment_terms = models.CharField(max_length=255, blank=True)
    created_by = person()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class PurchaseOrder(Coded):
    class Status(models.TextChoices):
        DRAFT = "draft", "Comparing prices"
        WAITING = "waiting", "Waiting for Baslyk"
        DIRECTOR = "director", "Waiting for the commercial director"
        APPROVED = "approved", "Accepted, on the way"
        ARRIVED = "arrived", "Handed to the warehouse"

    prefix = "PO"
    status = models.CharField(
        max_length=10, choices=Status.choices, default=Status.DRAFT, db_index=True
    )
    material = models.TextField()
    quantity_text = models.CharField(max_length=100, blank=True)
    supplier_name = models.CharField(max_length=255, blank=True)
    total = amount(default=0)
    payment_method = models.CharField(max_length=50, blank=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    approved_at = models.DateTimeField(null=True, blank=True)
    approved_by = person(null=True, blank=True)
    accepted_by = person(null=True, blank=True)
    decision_note = models.TextField(blank=True)
    # Why a draft is a draft again: boss_rejected or commercial_returned
    sent_back = models.CharField(max_length=20, blank=True)
    decided_at = models.DateTimeField(null=True, blank=True)
    arrived_at = models.DateTimeField(null=True, blank=True)

    class Meta(Coded.Meta):
        pass


class Quote(models.Model):
    """What one supplier asks for the whole order."""

    order = models.ForeignKey(PurchaseOrder, on_delete=models.CASCADE, related_name="quotes")
    supplier_name = models.CharField(max_length=255)
    total = amount()
    delivery_time = models.CharField(max_length=100, blank=True)
    note = models.CharField(max_length=500, blank=True)
    is_chosen = models.BooleanField(default=False)

    class Meta:
        ordering = ["total", "id"]
        constraints = [
            models.UniqueConstraint(
                fields=["order", "supplier_name"], name="one_quote_per_supplier"
            )
        ]


class PurchaseRequest(Coded):
    """The warehouse, or purchasing itself, asks for something."""

    class Urgency(models.TextChoices):
        URGENT = "Gyssagly", "Urgent"
        MEDIUM = "Orta", "Medium"
        NORMAL = "Adaty", "Normal"

    prefix = "TL"
    product = models.CharField(max_length=255)
    sku = models.CharField(max_length=64, blank=True)
    category = models.CharField(max_length=255, blank=True)
    quantity_text = models.CharField(max_length=100, blank=True)
    urgency = models.CharField(
        max_length=10, choices=Urgency.choices, default=Urgency.MEDIUM, db_index=True
    )
    estimated_cost = amount(default=0)
    note = models.TextField(blank=True)
    # Tiger's stock when the request was made; empty for materials Tiger does not know
    stock_then = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    stock_unit = models.CharField(max_length=20, blank=True)
    order = models.ForeignKey(
        PurchaseOrder, on_delete=models.PROTECT, null=True, blank=True, related_name="requests"
    )

    class Meta(Coded.Meta):
        pass


class PurchasePayment(Coded):
    """A supplier's invoice. Paying it is noted for the accountant and the Tiger operator."""

    class Stage(models.TextChoices):
        BOSS = "boss", "Waiting for Baslyk"
        ACCOUNTANT = "accountant", "Waiting for the accountant"
        PAID = "paid", "Paid"
        REJECTED = "rejected", "Rejected"

    class Method(models.TextChoices):
        BANK = "Pul geçirim", "Bank transfer"
        CASH = "Nagt / Kassa", "Cash"
        ADVANCE = "50% Awans", "Half in advance"

    prefix = "HF"
    order = models.ForeignKey(PurchaseOrder, on_delete=models.PROTECT, related_name="payments")
    amount = amount()
    method = models.CharField(max_length=20, choices=Method.choices, default=Method.BANK)
    stage = models.CharField(max_length=12, choices=Stage.choices, db_index=True)
    file_name = models.CharField(max_length=255, blank=True)
    file = models.FileField(upload_to="purchases/%Y/%m/", storage=private_storage, blank=True)
    decided_by = person(null=True, blank=True)
    decision_note = models.TextField(blank=True)
    reminded_at = models.DateTimeField(null=True, blank=True)
    paid_by = person(null=True, blank=True)
    paid_at = models.DateTimeField(null=True, blank=True)
    finance_entry = models.ForeignKey(
        FinanceEntry, on_delete=models.PROTECT, null=True, blank=True, related_name="+"
    )

    class Meta(Coded.Meta):
        pass

    @property
    def payable(self) -> Decimal:
        """What leaves the company now: half of the invoice for an advance."""
        if self.method == self.Method.ADVANCE:
            return (self.amount / 2).quantize(Decimal("0.01"))
        return self.amount


class ReceivingAct(Coded):
    prefix = "ACT"
    order = models.ForeignKey(PurchaseOrder, on_delete=models.PROTECT, related_name="acts")
    product = models.CharField(max_length=255)
    quantity = models.DecimalField(max_digits=12, decimal_places=2)
    quantity_text = models.CharField(max_length=100)
    warehouse = models.CharField(max_length=100, blank=True)
    quality_note = models.TextField(blank=True)
    shortage_text = models.CharField(max_length=100, blank=True)
    shortage_reason = models.CharField(max_length=50, blank=True)
    shortage_note = models.TextField(blank=True)
    handed_at = models.DateTimeField(null=True, blank=True)
    handed_by = person(null=True, blank=True)
    # The Tiger operator types it in like any goods the warehouse receives
    movement = models.OneToOneField(
        StockMovement, on_delete=models.PROTECT, null=True, blank=True, related_name="+"
    )

    class Meta(Coded.Meta):
        pass
