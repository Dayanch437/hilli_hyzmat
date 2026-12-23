from django.contrib.auth.models import AbstractUser, Permission
from django.db import models
from django.db.models import Q

from .enums import Roles
from .managers import StaffManager


class Role(models.Model):
    name = models.CharField(max_length=255, unique=True)
    permissions = models.ManyToManyField(
        Permission,
        blank=True,
        related_name="roles",
    )

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Staff(AbstractUser):
    roles = models.ManyToManyField(Role, related_name="staff_members", blank=True)
    phone_number = models.CharField(max_length=20, blank=True, null=True)
    tiger_salesman_ref = models.IntegerField(null=True, blank=True)
    tiger_account_code = models.CharField(max_length=50, blank=True)

    REQUIRED_FIELDS = []

    objects = StaffManager()

    @property
    def is_baslyk(self) -> bool:
        if not self.is_authenticated:
            return False
        return self.is_superuser or self.roles.filter(name=Roles.BASLYK).exists()

    def get_effective_permissions(self) -> list[str]:
        if not self.is_authenticated:
            return []
        perms = (
            Permission.objects.filter(
                Q(roles__staff_members=self) | Q(user=self) | Q(group__user=self)
            )
            .values_list("content_type__app_label", "codename")
            .distinct()
        )
        return sorted({f"{app}.{code}" for app, code in perms})

    def has_perm_code(self, perm_code: str) -> bool:
        if self.is_baslyk:
            return True
        return perm_code in self.get_effective_permissions()

    def __str__(self):
        return self.username
