from django.conf import settings
from django.db import models
from django.db.models import Q
from django.utils import timezone

from utils.models import BaseModel
from .enums import DeliveryStatus, LeadSource, LeadStage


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
