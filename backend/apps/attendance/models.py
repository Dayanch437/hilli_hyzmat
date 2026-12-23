from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q
from django.utils import timezone

from utils.models import BaseModel
from .enums import (
    AttendanceStatus,
    CheckInSource,
    LeaveStatus,
    LeaveType,
    TapAction,
)


def normalize_nfc_uid(uid: str) -> str:
    return uid.replace(":", "").replace("-", "").replace(" ", "").upper()


class NFCCard(BaseModel):
    uid = models.CharField(max_length=64, unique=True, db_index=True)
    staff = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="nfc_cards",
    )
    label = models.CharField(max_length=100, blank=True)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if self.uid:
            self.uid = normalize_nfc_uid(self.uid)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.staff} ({self.uid})"


class WorkSchedule(BaseModel):
    name = models.CharField(max_length=100, unique=True)
    start_time = models.TimeField()
    end_time = models.TimeField()
    grace_minutes = models.PositiveIntegerField(default=15)
    is_default = models.BooleanField(default=False)
    staff_members = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        blank=True,
        related_name="schedules",
    )

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return f"{self.name} ({self.start_time:%H:%M}-{self.end_time:%H:%M})"


class Attendance(BaseModel):
    staff = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="attendances",
    )
    schedule = models.ForeignKey(
        WorkSchedule,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="attendances",
    )
    date = models.DateField(default=timezone.localdate, db_index=True)
    check_in = models.DateTimeField(null=True, blank=True)
    check_out = models.DateTimeField(null=True, blank=True)
    status = models.CharField(
        max_length=20,
        choices=AttendanceStatus.choices,
        default=AttendanceStatus.PRESENT,
        db_index=True,
    )
    source = models.CharField(
        max_length=20,
        choices=CheckInSource.choices,
        default=CheckInSource.NFC,
    )
    note = models.TextField(blank=True)

    class Meta:
        ordering = ["-date", "-check_in"]
        constraints = [
            models.UniqueConstraint(
                fields=["staff", "date"],
                condition=Q(is_deleted=False),
                name="unique_active_attendance_per_staff_date",
            )
        ]

    def clean(self):
        super().clean()
        if self.check_in and self.check_out and self.check_out < self.check_in:
            raise ValidationError(
                {"check_out": "Check-out time cannot be earlier than check-in time."}
            )

    @property
    def worked_duration(self):
        if self.check_in and self.check_out:
            return self.check_out - self.check_in
        return None

    def __str__(self):
        return f"{self.staff} - {self.date} ({self.status})"


class NFCTapLog(BaseModel):
    uid = models.CharField(max_length=64, db_index=True)
    card = models.ForeignKey(
        NFCCard,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="tap_logs",
    )
    terminal = models.CharField(max_length=100, blank=True)
    action = models.CharField(max_length=30, choices=TapAction.choices)
    tapped_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-tapped_at"]

    def save(self, *args, **kwargs):
        if self.uid:
            self.uid = normalize_nfc_uid(self.uid)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.uid} - {self.action} @ {self.tapped_at}"


class LeaveRequest(BaseModel):
    staff = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="leave_requests",
    )
    leave_type = models.CharField(
        max_length=20,
        choices=LeaveType.choices,
        default=LeaveType.ANNUAL,
    )
    start_date = models.DateField()
    end_date = models.DateField()
    reason = models.TextField(blank=True)
    status = models.CharField(
        max_length=20,
        choices=LeaveStatus.choices,
        default=LeaveStatus.PENDING,
        db_index=True,
    )
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_leaves",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def clean(self):
        super().clean()
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValidationError(
                {"end_date": "End date cannot be earlier than start date."}
            )

    def __str__(self):
        return f"{self.staff} ({self.leave_type}: {self.start_date} to {self.end_date})"
