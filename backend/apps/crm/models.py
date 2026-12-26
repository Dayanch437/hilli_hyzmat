from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Q
from django.utils import timezone

from utils.files import private_storage
from utils.models import BaseModel
from .enums import (
    CustomerKind,
    DecisionStatus,
    DeliveryStatus,
    LeadSource,
    LeadStage,
    OrderSource,
    OrderStatus,
    PaymentMethod,
    VisitKind,
)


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
    # Filled when a seller logs a walk-in customer in the app
    visit_kind = models.CharField(max_length=20, choices=VisitKind.choices, blank=True)
    item_code = models.CharField(max_length=64, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.name} ({self.stage})"


class Delivery(BaseModel):
    """
    Zero-double-entry delivery dispatch linked directly to a real Logo Tiger sales invoice.
    Items and prices remain strictly in Logo Tiger (read live via tiger_invoice_ref).
    """

    tiger_invoice_ref = models.IntegerField(db_index=True)
    tiger_fiche_no = models.CharField(max_length=64, blank=True, db_index=True)
    customer_name = models.CharField(max_length=255, blank=True)
    customer_phone = models.CharField(max_length=50, blank=True)
    delivery_address = models.TextField(blank=True)
    warehouse_nr = models.IntegerField(null=True, blank=True)

    status = models.CharField(
        max_length=20,
        choices=DeliveryStatus.choices,
        default=DeliveryStatus.PENDING,
        db_index=True,
    )
    assigned_staff = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        blank=True,
        related_name="deliveries",
    )
    picked_up_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    note = models.TextField(blank=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["tiger_invoice_ref"],
                condition=Q(is_deleted=False),
                name="unique_active_delivery_per_tiger_invoice",
            )
        ]

    def mark_picked_up(self, user=None):
        self.status = DeliveryStatus.PICKED_UP
        if self.picked_up_at is None:
            self.picked_up_at = timezone.now()
        if user is not None:
            self.updated_by = user
        self.save(update_fields=["status", "picked_up_at", "updated_by", "updated_at"])

    def mark_delivered(self, user=None):
        self.status = DeliveryStatus.DELIVERED
        self.delivered_at = timezone.now()
        if user is not None:
            self.updated_by = user
        self.save(update_fields=["status", "delivered_at", "updated_by", "updated_at"])

    def __str__(self):
        return f"Delivery #{self.pk} ({self.tiger_fiche_no or self.tiger_invoice_ref} - {self.status})"


class OrderConflict(Exception):
    """The order is not at the stage this action needs."""


def default_loading_checklist() -> list[dict]:
    return [
        {"id": "c1", "label": "Polkadan çykaryldy", "checked": False},
        {"id": "c2", "label": "Bölekler we furnitura toplumy barlandy", "checked": False},
        {"id": "c3", "label": "Gorag plýonkasy bilen gaplandy", "checked": False},
        {"id": "c4", "label": "Ulaga ýüklendi", "checked": False},
    ]


class ZReport(models.Model):
    """A cashier's closed shift. Totals are frozen when the shift is closed."""

    cashier = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="z_reports"
    )
    closed_at = models.DateTimeField(default=timezone.now)
    cash = models.DecimalField(max_digits=14, decimal_places=2)
    terminal = models.DecimalField(max_digits=14, decimal_places=2)
    online = models.DecimalField(max_digits=14, decimal_places=2)
    receipts_count = models.PositiveIntegerField()
    # What the cashier counted in the drawer; empty for reports closed before this existed
    counted_cash = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    difference_reason = models.TextField(blank=True)

    class Meta:
        ordering = ["-closed_at"]

    @property
    def total(self):
        return self.cash + self.terminal + self.online

    @property
    def difference(self):
        """Counted minus expected: negative when money is missing."""
        return 0 if self.counted_cash is None else self.counted_cash - self.cash

    def __str__(self):
        return f"Z-{self.pk} {self.cashier}"


class Order(BaseModel):
    """
    A sale made in the app, shared by the seller, cashier, warehouse and driver panels.
    Logo Tiger is never written to: `tiger_entered_at` stays empty until the Tiger
    operator has typed the sale into Tiger and confirmed it here.
    """

    status = models.CharField(
        max_length=20, choices=OrderStatus.choices, default=OrderStatus.PENDING_PAYMENT, db_index=True
    )
    source = models.CharField(
        max_length=20, choices=OrderSource.choices, default=OrderSource.SELLER
    )
    seller = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="orders_sold"
    )
    customer_name = models.CharField(max_length=255, blank=True)
    customer_phone = models.CharField(max_length=50, blank=True)
    address = models.CharField(max_length=500, blank=True)
    note = models.TextField(blank=True)  # older sales have the delivery address here

    # Product facts are copied from Tiger at the moment of sale, so later changes do not alter it
    item_code = models.CharField(max_length=64, blank=True, db_index=True)
    item_name = models.CharField(max_length=255)
    unit = models.CharField(max_length=20, blank=True)
    quantity = models.PositiveIntegerField(default=1, validators=[MinValueValidator(1)])
    unit_price = models.DecimalField(max_digits=14, decimal_places=2)
    amount = models.DecimalField(max_digits=14, decimal_places=2)

    payment_method = models.CharField(max_length=20, choices=PaymentMethod.choices)
    cashier = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="orders_cashed",
    )
    paid_at = models.DateTimeField(null=True, blank=True, db_index=True)
    reject_reason = models.TextField(blank=True)
    z_report = models.ForeignKey(
        ZReport, on_delete=models.PROTECT, null=True, blank=True, related_name="orders"
    )

    checklist = models.JSONField(default=default_loading_checklist, blank=True)
    prepared_at = models.DateTimeField(null=True, blank=True)
    loaded_at = models.DateTimeField(null=True, blank=True)
    loaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="orders_loaded",
    )

    driver = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="orders_driven",
    )
    departed_at = models.DateTimeField(null=True, blank=True)
    installed_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    signer_name = models.CharField(max_length=255, blank=True)
    signed_at = models.DateTimeField(null=True, blank=True)
    delivery_note = models.TextField(blank=True)

    tiger_entered_at = models.DateTimeField(null=True, blank=True)
    tiger_entered_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="orders_entered_in_tiger",
    )
    tiger_fiche_no = models.CharField(max_length=64, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    @property
    def code(self) -> str:
        return f"#{1000 + self.pk}"

    @property
    def delivery_address(self) -> str:
        return self.address or self.note

    @property
    def extra_note(self) -> str:
        return self.note if self.address else ""

    def _need(self, *allowed: str) -> None:
        if self.status not in allowed:
            raise OrderConflict(f"{self.code}: {self.get_status_display()}")

    def pay(self, cashier, method: str | None = None) -> None:
        self._need(OrderStatus.PENDING_PAYMENT)
        self.status = OrderStatus.PAID
        self.cashier = cashier
        self.payment_method = method or self.payment_method
        self.paid_at = timezone.now()
        self.updated_by = cashier
        self.save()

    def reject(self, cashier, reason: str = "") -> None:
        self._need(OrderStatus.PENDING_PAYMENT)
        self.status = OrderStatus.REJECTED
        self.cashier = cashier
        self.reject_reason = reason
        self.updated_by = cashier
        self.save()

    def prepare(self, staff) -> None:
        self._need(OrderStatus.PAID)
        self.status = OrderStatus.PREPARED
        self.prepared_at = timezone.now()
        self.updated_by = staff
        self.save()

    def load(self, staff) -> None:
        self._need(OrderStatus.PAID, OrderStatus.PREPARED)
        now = timezone.now()
        self.status = OrderStatus.LOADED
        self.prepared_at = self.prepared_at or now
        self.loaded_at = now
        self.loaded_by = staff
        self.checklist = [{**step, "checked": True} for step in self.checklist]
        self.updated_by = staff
        self.save()

    def take(self, driver) -> None:
        """The driver confirms the load is on their vehicle; it is theirs from now on."""
        self._need(OrderStatus.LOADED)
        self.driver = driver
        self.updated_by = driver
        self.save()

    def depart(self, driver) -> None:
        self._need(OrderStatus.LOADED)
        self.driver = driver
        self.status = OrderStatus.ON_WAY
        self.departed_at = timezone.now()
        self.updated_by = driver
        self.save()

    def install(self, driver) -> None:
        self._need(OrderStatus.ON_WAY)
        self.status = OrderStatus.INSTALLED
        self.installed_at = timezone.now()
        self.updated_by = driver
        self.save()

    def complete(self, driver, note: str = "") -> None:
        self._need(OrderStatus.ON_WAY, OrderStatus.INSTALLED)
        now = timezone.now()
        self.status = OrderStatus.COMPLETED
        self.installed_at = self.installed_at or now
        self.completed_at = now
        self.delivery_note = note or self.delivery_note
        self.updated_by = driver
        self.save()

    def sign(self, driver, signer_name: str) -> None:
        self._need(OrderStatus.ON_WAY, OrderStatus.INSTALLED, OrderStatus.COMPLETED)
        self.signer_name = signer_name
        self.signed_at = timezone.now()
        self.updated_by = driver
        self.save()

    def __str__(self):
        return f"{self.code} {self.item_name}"


class OrderPhoto(models.Model):
    """Proof of delivery. Files are private: they show customers' homes."""

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="photos")
    file = models.FileField(upload_to="orders/%Y/%m/", storage=private_storage)
    label = models.CharField(max_length=255, blank=True)
    is_signature = models.BooleanField(default=False)
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]


class StockMovement(models.Model):
    """Goods noted by the warehouse. Tiger's stock changes only when its operator enters them."""

    is_inbound = models.BooleanField()
    item_code = models.CharField(max_length=64, blank=True)
    item_name = models.CharField(max_length=255)
    quantity = models.DecimalField(
        max_digits=12, decimal_places=2, validators=[MinValueValidator(0)]
    )
    source = models.CharField(max_length=255, blank=True)
    zone = models.CharField(max_length=100, blank=True)
    waybill_no = models.CharField(max_length=64, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="stock_movements"
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    tiger_entered_at = models.DateTimeField(null=True, blank=True)
    tiger_entered_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    tiger_fiche_no = models.CharField(max_length=64, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    @property
    def code(self) -> str:
        return f"{'GR' if self.is_inbound else 'ÇK'}-{self.pk}"


class ItemPlace(models.Model):
    """Where a Tiger product lies in the warehouse."""

    item_code = models.CharField(max_length=64, unique=True)
    zone = models.CharField(max_length=100, blank=True)
    min_limit = models.PositiveIntegerField(default=1)


class InventoryCount(models.Model):
    started_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    started_at = models.DateTimeField(default=timezone.now)
    finished_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-id"]
        constraints = [
            models.UniqueConstraint(
                models.Value(1),
                condition=Q(finished_at__isnull=True),
                name="only_one_open_inventory_count",
            )
        ]

    @property
    def code(self) -> str:
        return f"INV-{self.started_at.year}-{self.pk}"


class CountLine(models.Model):
    count = models.ForeignKey(InventoryCount, on_delete=models.CASCADE, related_name="lines")
    item_code = models.CharField(max_length=64)
    item_name = models.CharField(max_length=255)
    system_qty = models.DecimalField(max_digits=12, decimal_places=2)
    physical_qty = models.DecimalField(max_digits=12, decimal_places=2)
    counted_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    counted_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["item_name"]
        constraints = [
            models.UniqueConstraint(fields=["count", "item_code"], name="unique_item_per_count")
        ]


class Vehicle(models.Model):
    name = models.CharField(max_length=100)
    plate = models.CharField(max_length=20, unique=True)
    driver = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="vehicle",
    )
    details = models.TextField(blank=True, help_text="One per line, e.g. Model: Toyota HiAce 2018")
    tools = models.TextField(blank=True, help_text="One tool per line")

    def __str__(self):
        return f"{self.name} ({self.plate})"


class VehicleIssue(models.Model):
    vehicle = models.ForeignKey(Vehicle, on_delete=models.CASCADE, null=True, blank=True)
    reported_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    is_tools = models.BooleanField(default=False)
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    is_resolved = models.BooleanField(default=False)

    class Meta:
        ordering = ["-created_at"]


class ToolsCheck(models.Model):
    vehicle = models.ForeignKey(Vehicle, on_delete=models.CASCADE, related_name="tool_checks")
    staff = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    checked_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-checked_at"]


class FinanceEntry(models.Model):
    """
    Money noted by the accountant in the app. Balances come from Tiger, so an entry
    changes nothing until the Tiger operator has typed it in.
    """

    class Kind(models.TextChoices):
        INCOME = "income", "Income"
        EXPENSE = "expense", "Expense"
        TRANSFER = "transfer", "Transfer between accounts"
        ADVANCE = "advance", "Salary advance"

    kind = models.CharField(max_length=10, choices=Kind.choices)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    description = models.TextField(blank=True)
    counterparty = models.CharField(max_length=255, blank=True)
    category = models.CharField(max_length=100, blank=True)
    account = models.CharField(max_length=255, blank=True)
    to_account = models.CharField(max_length=255, blank=True)
    payment_type = models.CharField(max_length=50, blank=True)
    staff_account = models.CharField(max_length=50, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="finance_entries"
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    tiger_entered_at = models.DateTimeField(null=True, blank=True)
    tiger_entered_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    tiger_fiche_no = models.CharField(max_length=64, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        verbose_name_plural = "finance entries"

    @property
    def code(self) -> str:
        return f"MB-{self.pk}"


class PayrollApproval(models.Model):
    """The accountant checked a month's payroll. Paying it happens in Tiger."""

    month = models.DateField(unique=True)
    approved_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    approved_at = models.DateTimeField(auto_now_add=True)


class TaxFiling(models.Model):
    title = models.CharField(max_length=255)
    period = models.CharField(max_length=100, blank=True)
    amount = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    filed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    filed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-filed_at"]


class TigerEntry(models.Model):
    """Something the app only notes: it counts once the Tiger operator has typed it in."""

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+"
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    tiger_entered_at = models.DateTimeField(null=True, blank=True)
    tiger_entered_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    tiger_fiche_no = models.CharField(max_length=64, blank=True)

    class Meta:
        abstract = True
        ordering = ["-created_at", "-id"]


class Decision(models.Model):
    """A request that the commercial director or Baslyk answers once."""

    status = models.CharField(
        max_length=10,
        choices=DecisionStatus.choices,
        default=DecisionStatus.PENDING,
        db_index=True,
    )
    decided_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True, related_name="+"
    )
    decided_at = models.DateTimeField(null=True, blank=True)
    decision_note = models.TextField(blank=True)

    class Meta:
        abstract = True

    def decide(self, staff, approve: bool, note: str = "") -> None:
        self.status = DecisionStatus.APPROVED if approve else DecisionStatus.REJECTED
        self.decided_by = staff
        self.decided_at = timezone.now()
        self.decision_note = note
        self.save(update_fields=["status", "decided_by", "decided_at", "decision_note"])


class DiscountRequest(Decision):
    """A seller asks for a lower price; an approved request is good for one sale."""

    seller = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="discount_requests"
    )
    item_code = models.CharField(max_length=64, db_index=True)
    item_name = models.CharField(max_length=255)
    quantity = models.PositiveIntegerField(default=1, validators=[MinValueValidator(1)])
    base_price = models.DecimalField(max_digits=14, decimal_places=2)
    percent = models.DecimalField(max_digits=5, decimal_places=2)
    customer_name = models.CharField(max_length=255, blank=True)
    reason = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    order = models.OneToOneField(
        Order, on_delete=models.PROTECT, null=True, blank=True, related_name="discount"
    )

    class Meta:
        ordering = ["-created_at", "-id"]

    @property
    def code(self) -> str:
        return f"AR-{self.pk}"

    @property
    def is_used(self) -> bool:
        return self.order is not None and self.order.status != OrderStatus.REJECTED


class ItemPolicy(models.Model):
    """The largest discount the commercial director allows on one product."""

    item_code = models.CharField(max_length=64, unique=True)
    max_discount = models.DecimalField(max_digits=5, decimal_places=2)
    updated_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = "item policies"


class PriceChange(Decision, TigerEntry):
    """A new sales price. Sales keep using Tiger's price until the operator has entered it."""

    item_code = models.CharField(max_length=64, db_index=True)
    item_name = models.CharField(max_length=255)
    old_price = models.DecimalField(max_digits=14, decimal_places=2)
    new_price = models.DecimalField(max_digits=14, decimal_places=2)
    note = models.TextField(blank=True)

    @property
    def code(self) -> str:
        return f"BH-{self.pk}"


class SalesTarget(models.Model):
    """
    A seller's sales plan for one month. `seller_key` is t{Tiger salesman} or, for people
    not linked to Tiger, s{staff id}: most Tiger sellers have no app account.
    """

    month = models.DateField()
    seller_key = models.CharField(max_length=20)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    set_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["month", "seller_key"], name="one_target_per_month")
        ]


class BonusRule(models.Model):
    """
    Baslyk's sales bonus tiers, valid from `from_month` until a newer rule. Old rules stay,
    so past months keep the one they had.
    """

    # [{"minPlanPercent": 100, "ratePercent": 2}], highest plan first; empty means no bonus
    tiers = models.JSONField(default=list, blank=True)
    from_month = models.DateField()
    set_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-from_month", "-id"]


class BonusApproval(models.Model):
    """Freezes one person's sales bonus: later sales, returns or rules do not change it."""

    month = models.DateField()
    staff_key = models.CharField(max_length=20)  # as SalesTarget.seller_key
    sales = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    plan_percent = models.FloatField(default=0)
    amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    approved_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    approved_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["month", "staff_key"], name="one_bonus_approval")
        ]


class BonusAward(models.Model):
    """An extra bonus Baslyk gave by hand."""

    month = models.DateField()
    staff_key = models.CharField(max_length=20)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    reason = models.CharField(max_length=500)
    given_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]
        indexes = [models.Index(fields=["month", "staff_key"])]


class CompanySettings(models.Model):
    """One row for the whole company, edited by Baslyk."""

    values = models.JSONField(default=dict, blank=True)
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    updated_at = models.DateTimeField(auto_now=True)


class Customer(TigerEntry):
    """
    A customer added in the app, or the type given to one that Tiger already has.
    `tiger_fiche_no` holds the customer's account code in Tiger.
    """

    name = models.CharField(max_length=255)
    phone = models.CharField(max_length=50, blank=True, db_index=True)
    kind = models.CharField(
        max_length=20, choices=CustomerKind.choices, default=CustomerKind.RETAIL
    )
    company_name = models.CharField(max_length=255, blank=True)
    city = models.CharField(max_length=100, blank=True)

    @property
    def code(self) -> str:
        return f"MŞ-{self.pk}"


class Contract(TigerEntry):
    customer_name = models.CharField(max_length=255)
    contract_type = models.CharField(max_length=255)
    planned_amount = models.DecimalField(max_digits=14, decimal_places=2)
    discount_percent = models.DecimalField(max_digits=5, decimal_places=2, default=0)

    @property
    def code(self) -> str:
        return f"ŞR-{self.pk}"
