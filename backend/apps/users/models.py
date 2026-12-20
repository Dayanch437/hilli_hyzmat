from django.contrib.auth.models import AbstractUser
from django.db import models

from .managers import StaffManager


class Role(models.Model):
    name = models.CharField(max_length=255, unique=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Staff(AbstractUser):
    roles = models.ManyToManyField(Role, related_name="staff_members", blank=True)

    REQUIRED_FIELDS = []

    objects = StaffManager()

    def __str__(self):
        return self.username
