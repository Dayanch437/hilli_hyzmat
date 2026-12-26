from django.conf import settings
from django.db import models

from utils.models import BaseModel


class Chat(BaseModel):
    name = models.CharField(max_length=255, blank=True)
    is_group = models.BooleanField(default=False)
    # Set only for built-in channels, whose members follow from people's roles
    slug = models.CharField(max_length=50, unique=True, null=True, blank=True)
    participants = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        related_name="chats",
        blank=True,
    )

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self):
        return self.name or f"Chat #{self.pk}"


class Message(BaseModel):
    chat = models.ForeignKey(Chat, on_delete=models.CASCADE, related_name="messages")
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="sent_messages",
    )
    text = models.TextField()
    attachment_label = models.CharField(max_length=255, blank=True)
    read_by = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        related_name="read_messages",
        blank=True,
    )

    class Meta:
        ordering = ["created_at"]

    def __str__(self):
        return f"{self.sender} @ Chat #{self.chat_id}: {self.text[:40]}"


class Notification(models.Model):
    """One line under a person's bell. Nothing leaves the app: there is no push yet."""

    class Kind(models.TextChoices):
        CHAT = "chat", "Direct message"
        TASK = "task", "Task"
        ORDER = "order", "Sale at the next step"
        APPROVAL = "approval", "Waiting for a decision"

    staff = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications"
    )
    kind = models.CharField(max_length=10, choices=Kind.choices)
    title = models.CharField(max_length=255)
    body = models.CharField(max_length=500, blank=True)
    # What to open: the order, task or request; for a chat its channel id
    target = models.CharField(max_length=64, blank=True)
    chat = models.ForeignKey(Chat, on_delete=models.CASCADE, null=True, blank=True)
    created_at = models.DateTimeField()
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [models.Index(fields=["staff", "read_at"])]

    def __str__(self):
        return f"{self.staff}: {self.title}"


class LiveConnection(models.Model):
    """One open WebSocket. Rows left behind by a crash are ignored once they are old."""

    staff = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="live_connections"
    )
    channel = models.CharField(max_length=255, unique=True)
    seen_at = models.DateTimeField(db_index=True)
