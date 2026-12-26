from datetime import timedelta

from django.contrib.auth.models import AbstractUser, Permission
from django.db import models
from django.db.models import Q
from django.utils import timezone

from .enums import FINANCE_ACCESS_KEYS, FINANCE_ROLES, AccessKey, Panel, Roles
from .managers import StaffManager
from .phones import normalize_phone


ONLINE_WINDOW = timedelta(minutes=5)


def clean_access(access: dict | None) -> dict[str, bool]:
    """Return a full {switch: bool} map; missing switches are off."""
    access = access or {}
    return {key: access.get(key) is True for key in AccessKey.values}


class Role(models.Model):
    name = models.CharField(max_length=255, unique=True)
    permissions = models.ManyToManyField(
        Permission,
        blank=True,
        related_name="roles",
    )
    panel = models.CharField(max_length=20, choices=Panel.choices, blank=True)
    is_enabled = models.BooleanField(default=True)
    access = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["name"]

    @property
    def is_system(self) -> bool:
        return self.name in Roles.values

    @property
    def is_finance(self) -> bool:
        """Roles that open company money, so only Baslyk may assign them."""
        access = self.access or {}
        return self.name in FINANCE_ROLES or any(access.get(k) for k in FINANCE_ACCESS_KEYS)

    def __str__(self):
        return self.name


class Staff(AbstractUser):
    roles = models.ManyToManyField(Role, related_name="staff_members", blank=True)
    phone_number = models.CharField(max_length=20, blank=True, null=True)
    tiger_salesman_ref = models.IntegerField(null=True, blank=True)
    tiger_account_code = models.CharField(max_length=50, blank=True)
    # Personal switches; when set they replace the switches of the person's roles.
    access_override = models.JSONField(null=True, blank=True)
    must_change_password = models.BooleanField(default=False)
    # Raising the epoch ends every session except the one whose token id is kept.
    session_epoch = models.PositiveIntegerField(default=0)
    kept_session = models.CharField(max_length=255, blank=True)
    dashboard_config = models.JSONField(default=dict, blank=True)
    last_seen = models.DateTimeField(null=True, blank=True)
    # When the last live connection closed; empty while one is open
    left_at = models.DateTimeField(null=True, blank=True)
    # Preferences of the app's profile and settings pages, by page name
    app_data = models.JSONField(default=dict, blank=True)

    REQUIRED_FIELDS = []

    objects = StaffManager()

    def save(self, *args, **kwargs):
        if self.phone_number:
            self.phone_number = normalize_phone(self.phone_number)
        super().save(*args, **kwargs)

    @property
    def is_baslyk(self) -> bool:
        if not self.is_authenticated:
            return False
        return self.is_superuser or any(role.name == Roles.BASLYK for role in self.roles.all())

    @property
    def is_locked_out(self) -> bool:
        """True when the person has roles but Baslyk switched all of them off."""
        if self.is_superuser:
            return False
        roles = self.roles.all()
        return bool(roles) and not any(r.is_enabled or r.name == Roles.BASLYK for r in roles)

    @property
    def is_online(self) -> bool:
        """
        With a live connection this ends the moment it closes. Without one, activity in the
        last five minutes counts.
        """
        if self.last_seen is None or timezone.now() - self.last_seen >= ONLINE_WINDOW:
            return False
        return self.left_at is None or self.last_seen > self.left_at

    def touch(self) -> None:
        """Remember activity, writing at most once a minute."""
        now = timezone.now()
        came_back = bool(self.left_at and self.last_seen and self.last_seen <= self.left_at)
        if self.last_seen is None or came_back or now - self.last_seen > timedelta(minutes=1):
            type(self).objects.filter(pk=self.pk).update(last_seen=now)
            self.last_seen = now

    def end_sessions(self, keep: str = "") -> None:
        """Sign the person out everywhere, optionally keeping one token id signed in."""
        self.session_epoch += 1
        self.kept_session = keep
        self.save(update_fields=["session_epoch", "kept_session"])

    def is_session_valid(self, token) -> bool:
        return token.get("epoch", 0) == self.session_epoch or (
            bool(self.kept_session) and token.get("jti") == self.kept_session
        )

    @property
    def has_finance_access(self) -> bool:
        override = self.access_override or {}
        return any(override.get(k) for k in FINANCE_ACCESS_KEYS) or any(
            role.is_finance for role in self.roles.all()
        )

    def get_panels(self) -> list[str]:
        """Panels this person may open; Baslyk opens all of them."""
        if self.is_baslyk:
            return list(Panel.values)
        mine = {role.panel for role in self.roles.all() if role.is_enabled}
        return [panel for panel in Panel.values if panel in mine]

    def get_access(self) -> dict[str, bool]:
        """Effective switches: all for Baslyk, else the override, else the enabled roles."""
        if not self.is_authenticated:
            return clean_access(None)
        if self.is_baslyk:
            return dict.fromkeys(AccessKey.values, True)
        if self.access_override is not None:
            return clean_access(self.access_override)
        maps = [clean_access(role.access) for role in self.roles.all() if role.is_enabled]
        return {key: any(m[key] for m in maps) for key in AccessKey.values}

    def get_effective_permissions(self) -> list[str]:
        if not self.is_authenticated:
            return []
        perms = (
            Permission.objects.filter(
                Q(roles__staff_members=self, roles__is_enabled=True)
                | Q(user=self)
                | Q(group__user=self)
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
