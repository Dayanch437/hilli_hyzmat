"""
Goods bought abroad: from the factory order to the retail price Baslyk sets.

ordered -> shipped -> customs -> warehouse is the `stage`, moved by hand. The money side
goes its own way: counted -> finalized -> submitted -> approved.
"""

from decimal import ROUND_HALF_UP, Decimal
from functools import cached_property

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone

from crm.models import FinanceEntry, PriceChange
from utils.files import private_storage
from utils.models import BaseModel

ZERO = Decimal(0)


def cents(value) -> Decimal:
    return Decimal(value).quantize(Decimal("0.01"), ROUND_HALF_UP)


def usd():
    return models.DecimalField(
        max_digits=14, decimal_places=2, default=0, validators=[MinValueValidator(0)]
    )


class AllocationRule(models.TextChoices):
    """The app's own wording: how customs and freight are divided between products."""

    VALUE = "Invoice bahasyna proporsional (%)", "By value"
    VOLUME = "Göwrüme görä paýlamak (m³)", "By volume"
    WEIGHT = "Agrama görä paýlamak (kg)", "By weight"


class ImportSettings(models.Model):
    """One row for the whole company: everyone must see the same landed cost."""

    # 20 is the rate Logo Tiger has used for every day so far
    exchange_rate = models.DecimalField(max_digits=10, decimal_places=4, default=Decimal(20))
    allocation_rule = models.CharField(
        max_length=50, choices=AllocationRule.choices, default=AllocationRule.VALUE
    )
    notify_boss_in_chat = models.BooleanField(default=True)
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = "import settings"

    @classmethod
    def current(cls) -> "ImportSettings":
        return cls.objects.get_or_create(pk=1)[0]


class Stage(models.IntegerChoices):
    PRODUCTION = 1, "Önümçilikde"
    TRANSIT = 2, "Ýolda"
    CUSTOMS = 3, "Gümrükde"
    WAREHOUSE = 4, "Skladda ✓"


class Shipment(BaseModel):
    """A factory order and later its container; the app calls it an order or a batch."""

    supplier = models.CharField(max_length=255)
    country = models.CharField(max_length=100)
    transport = models.CharField(max_length=50, default="TIR")
    invoice_no = models.CharField(max_length=64, blank=True, db_index=True)
    container_no = models.CharField(max_length=100, blank=True)
    eta = models.CharField(max_length=50, blank=True)  # free text in the app: "24 Ýanwar"
    stage = models.PositiveSmallIntegerField(choices=Stage.choices, default=Stage.PRODUCTION)
    received_at = models.DateTimeField(null=True, blank=True)

    # Used until the product list is uploaded; then the lines decide
    declared_qty = models.PositiveIntegerField(default=0)
    declared_usd = usd()
    # Used until the first real expense is noted
    planned_costs_usd = usd()

    invoice_name = models.CharField(max_length=255, blank=True)
    invoice_file = models.FileField(
        upload_to="imports/%Y/%m/", storage=private_storage, blank=True
    )
    packing_name = models.CharField(max_length=255, blank=True)
    packing_file = models.FileField(
        upload_to="imports/%Y/%m/", storage=private_storage, blank=True
    )

    use_actual_qty = models.BooleanField(default=True)
    act_made_at = models.DateTimeField(null=True, blank=True)
    finalized_at = models.DateTimeField(null=True, blank=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    note = models.TextField(blank=True)
    approved_at = models.DateTimeField(null=True, blank=True)
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True, related_name="+"
    )
    # Frozen at approval: a later rate must not change what Baslyk decided on
    approved_rate = models.DecimalField(max_digits=10, decimal_places=4, null=True, blank=True)
    approved_rule = models.CharField(max_length=50, blank=True)
    warehouse_told_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["invoice_no"],
                condition=~models.Q(invoice_no="") & models.Q(is_deleted=False),
                name="one_shipment_per_invoice",
            )
        ]

    @property
    def code(self) -> str:
        return f"IMP-{timezone.localtime(self.created_at).year}-{self.pk}"

    @property
    def number(self) -> str:
        """What people call it: the invoice number once there is one."""
        return self.invoice_no or self.code

    @cached_property
    def rows(self) -> list["ShipmentLine"]:
        return list(self.lines.all())

    @cached_property
    def costs(self) -> list["ShipmentExpense"]:
        return list(self.expenses.all())

    @property
    def is_itemized(self) -> bool:
        return any(not row.is_total for row in self.rows)

    @property
    def is_counted(self) -> bool:
        return bool(self.rows) and all(row.actual_qty is not None for row in self.rows)

    @property
    def invoice_qty(self) -> int:
        return sum(row.invoice_qty for row in self.rows) if self.rows else self.declared_qty

    @property
    def actual_qty(self) -> int | None:
        return sum(row.actual_qty for row in self.rows) if self.is_counted else None

    @property
    def invoice_usd(self) -> Decimal:
        if not self.is_itemized:
            return self.declared_usd
        return cents(sum(row.invoice_qty * row.unit_price_usd for row in self.rows))

    @property
    def differences(self) -> list["ShipmentLine"]:
        """Per product: two missing sofas and two extra beds are not "equal"."""
        return [row for row in self.rows if row.diff_qty]

    @property
    def diff_usd(self) -> Decimal:
        return cents(sum((row.diff_qty * row.unit_price_usd for row in self.rows), ZERO))

    def base_qty(self, row: "ShipmentLine") -> int:
        """Pieces the cost is divided over: those that arrived, or those on the invoice."""
        if self.use_actual_qty and row.actual_qty is not None:
            return row.actual_qty
        return row.invoice_qty

    @property
    def goods_usd(self) -> Decimal:
        if not self.is_counted or not self.use_actual_qty:
            return self.invoice_usd
        return cents(self.invoice_usd + self.diff_usd)

    @property
    def costs_usd(self) -> Decimal:
        """Real expenses replace the planned sum, so nothing is counted twice."""
        if self.costs:
            return sum((cost.amount_usd for cost in self.costs), ZERO)
        return self.planned_costs_usd

    @property
    def paid_usd(self) -> Decimal:
        return sum((cost.amount_usd for cost in self.costs if cost.paid_at), ZERO)

    @property
    def landed_usd(self) -> Decimal:
        return self.goods_usd + self.costs_usd

    def rate(self, current: ImportSettings) -> Decimal:
        return self.approved_rate or current.exchange_rate

    def costs_per_piece(self, current: ImportSettings) -> dict[int, Decimal]:
        """
        Customs and freight per piece, by line id. Falls back to value when a line has no
        weight or volume, since leaving it out would make that product look too cheap.
        """
        rule = self.approved_rule or current.allocation_rule
        base = {row.pk: self.base_qty(row) for row in self.rows}
        used = [row for row in self.rows if base[row.pk]]
        field = {
            AllocationRule.VOLUME: "volume_m3", AllocationRule.WEIGHT: "weight_kg",
        }.get(rule, "unit_price_usd")
        if not all(getattr(row, field) for row in used):
            field = "unit_price_usd"
        share = {row.pk: base[row.pk] * getattr(row, field) for row in used}
        total = sum(share.values(), ZERO)
        if not total:
            return {}
        return {
            row.pk: self.costs_usd * share[row.pk] / total / base[row.pk] for row in used
        }

    def __str__(self):
        return f"{self.number} {self.supplier}"


class ShipmentLine(models.Model):
    shipment = models.ForeignKey(Shipment, on_delete=models.CASCADE, related_name="lines")
    sku = models.CharField(max_length=64)
    name = models.CharField(max_length=255)
    invoice_qty = models.PositiveIntegerField(default=0)
    actual_qty = models.PositiveIntegerField(null=True, blank=True)
    unit_price_usd = usd()
    weight_kg = models.DecimalField(max_digits=12, decimal_places=3, default=0)  # one piece
    volume_m3 = models.DecimalField(max_digits=12, decimal_places=4, default=0)  # one piece
    # Stands for the whole container while only its total quantity is known
    is_total = models.BooleanField(default=False)
    resolution = models.CharField(max_length=255, blank=True)
    is_confirmed = models.BooleanField(default=False)
    retail_price = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    price_change = models.ForeignKey(
        PriceChange, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )

    class Meta:
        ordering = ["id"]
        constraints = [
            models.UniqueConstraint(fields=["shipment", "sku"], name="one_line_per_sku")
        ]

    @property
    def diff_qty(self) -> int:
        return 0 if self.actual_qty is None else self.actual_qty - self.invoice_qty


class ShipmentExpense(models.Model):
    class Category(models.TextChoices):
        DUTY = "Gümrük paç / salgyt", "Duty and tax"
        TRANSPORT = "Ulag (TIR reýs)", "Transport"
        BROKER = "Broker & Terminal", "Broker and terminal"
        STORAGE = "Gümrük ammar & barlag", "Customs storage and inspection"
        PLANNED = "Meýilleşdirilen çykdajy", "The planned sum, paid as it was"

    shipment = models.ForeignKey(Shipment, on_delete=models.PROTECT, related_name="expenses")
    category = models.CharField(max_length=50, choices=Category.choices)
    amount_usd = usd()
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    paid_at = models.DateTimeField(null=True, blank=True)
    # The accountant's note; the Tiger operator types it in like any other expense
    finance_entry = models.ForeignKey(
        FinanceEntry, on_delete=models.PROTECT, null=True, blank=True, related_name="+"
    )

    class Meta:
        ordering = ["id"]
