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
