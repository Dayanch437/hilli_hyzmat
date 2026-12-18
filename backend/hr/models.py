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

    def __str__(self):
        return self.title
