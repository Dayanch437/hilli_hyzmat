from django.db import models


class AttendanceStatus(models.TextChoices):
    PRESENT = "present", "Present"
    LATE = "late", "Late"
    ABSENT = "absent", "Absent"
    HALF_DAY = "half_day", "Half Day"
    ON_LEAVE = "on_leave", "On Leave"


class CheckInSource(models.TextChoices):
    NFC = "nfc", "NFC"
    MANUAL = "manual", "Manual"
    APP = "app", "App"


class TapAction(models.TextChoices):
    CHECK_IN = "check_in", "Check In"
    CHECK_OUT = "check_out", "Check Out"
    IGNORED_DUPLICATE = "ignored_duplicate", "Ignored Duplicate"
    UNKNOWN_CARD = "unknown_card", "Unknown Card"
    INACTIVE_CARD = "inactive_card", "Inactive Card"


class LeaveType(models.TextChoices):
    ANNUAL = "annual", "Annual"
    SICK = "sick", "Sick"
    UNPAID = "unpaid", "Unpaid"
    OTHER = "other", "Other"


class LeaveStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    APPROVED = "approved", "Approved"
    REJECTED = "rejected", "Rejected"
