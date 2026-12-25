from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone

from utils.models import BaseModel
from .enums import Status


class Task(BaseModel):
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )

    taken_at = models.DateTimeField(null=True, blank=True)
    finished_at = models.DateTimeField(null=True, blank=True)
    deadline = models.DateTimeField(null=True, blank=True)

    assigned_to = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        blank=True,
        related_name="tasks",
    )
    is_public = models.BooleanField(default=False, db_index=True)
    is_urgent = models.BooleanField(default=False)
    # Directives are tasks from management; every recipient has a TaskProgress row.
    is_directive = models.BooleanField(default=False, db_index=True)
    audience = models.CharField(max_length=255, blank=True)
    audience_role = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def clean(self):
        super().clean()
        if self.taken_at and self.finished_at and self.finished_at < self.taken_at:
            raise ValidationError(
                {"finished_at": "Finished time cannot be earlier than taken time."}
            )

    def take(self, staff):
        self.assigned_to.add(staff)
        update_fields = []
        if self.status == Status.PENDING:
            self.status = Status.IN_PROGRESS
            update_fields.append("status")
        if self.taken_at is None:
            self.taken_at = timezone.now()
            update_fields.append("taken_at")
        if update_fields:
            update_fields.append("updated_at")
            self.save(update_fields=update_fields)

    def leave(self, staff):
        self.assigned_to.remove(staff)

    def finish(self):
        self.status = Status.COMPLETED
        self.finished_at = timezone.now()
        self.save(update_fields=["status", "finished_at", "updated_at"])

    @property
    def is_overdue(self) -> bool:
        return bool(
            self.deadline
            and self.deadline < timezone.now()
            and self.status not in (Status.COMPLETED, Status.CANCELLED)
        )

    def __str__(self):
        return self.title


class TaskProgress(models.Model):
    """How far one recipient of a directive is; the task closes when all are done."""

    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name="progress")
    staff = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="task_progress"
    )
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    seen_at = models.DateTimeField(null=True, blank=True)
    finished_at = models.DateTimeField(null=True, blank=True)
    report_note = models.TextField(blank=True)
    photo_name = models.CharField(max_length=255, blank=True)
    sub_steps = models.JSONField(default=list, blank=True)

    class Meta:
        ordering = ["id"]
        constraints = [
            models.UniqueConstraint(fields=["task", "staff"], name="unique_progress_per_task_staff")
        ]

    def start(self):
        if self.status != Status.PENDING:
            return
        self.status = Status.IN_PROGRESS
        self.save(update_fields=["status"])
        if self.task.status == Status.PENDING:
            self.task.status = Status.IN_PROGRESS
            self.task.taken_at = timezone.now()
            self.task.save(update_fields=["status", "taken_at", "updated_at"])

    def complete(self):
        if self.status != Status.COMPLETED:
            self.status = Status.COMPLETED
            self.finished_at = timezone.now()
        self.save()
        if not self.task.progress.exclude(status=Status.COMPLETED).exists():
            self.task.finish()
        elif self.task.status == Status.PENDING:
            self.task.status = Status.IN_PROGRESS
            self.task.save(update_fields=["status", "updated_at"])

    def __str__(self):
        return f"{self.task} - {self.staff} ({self.status})"
