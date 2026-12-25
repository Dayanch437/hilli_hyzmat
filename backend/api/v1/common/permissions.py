from rest_framework.permissions import BasePermission

from users.enums import Roles


def has_role(user, *role_names: str) -> bool:
    """Return True if an authenticated user is a superuser or holds any of role_names."""
    if not user or not user.is_authenticated:
        return False
    if user.is_superuser:
        return True
    return user.roles.filter(name__in=role_names, is_enabled=True).exists()


def has_access(user, *keys: str) -> bool:
    """Return True if every given permission switch is on for the user (always for Baslyk)."""
    if not user or not user.is_authenticated:
        return False
    access = user.get_access()
    return all(access.get(key, False) for key in keys)


def has_perm_code(user, *perm_codes: str) -> bool:
    """Return True if user is Baslyk/superuser or holds any of perm_codes."""
    if not user or not user.is_authenticated:
        return False
    if getattr(user, "is_baslyk", False):
        return True
    effective = set(user.get_effective_permissions())
    return any(code in effective for code in perm_codes)


class IsBaslyk(BasePermission):
    """Allow access only to superusers or users with the Baslyk role."""

    def has_permission(self, request, view):
        return bool(request.user and getattr(request.user, "is_baslyk", False))


class HasAnyRole(BasePermission):
    """DRF permission checking `view.allowed_roles`."""

    def has_permission(self, request, view):
        allowed_roles = getattr(view, "allowed_roles", ())
        if not allowed_roles:
            return bool(request.user and request.user.is_authenticated)
        return has_role(request.user, *allowed_roles)


class IsBaslykOrHR(BasePermission):
    """Allow access to superusers, Baslyk, or Isgarler Bolumi (HR)."""

    def has_permission(self, request, view):
        return has_role(request.user, Roles.BASLYK, Roles.ISGARLER_BOLUMI)


class HasModulePermission(BasePermission):
    """
    Check `view.required_permissions`:
      - dict keyed by HTTP method, e.g. {"GET": ["hr.view_task"], "POST": ["hr.add_task"]}
      - or iterable of permission codes applied to all methods.
    Baslyk / superusers always pass.
    """

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if getattr(user, "is_baslyk", False):
            return True

        required = getattr(view, "required_permissions", None)
        if not required:
            return True
        if isinstance(required, dict):
            codes = required.get(request.method, ())
            if not codes:
                return True
        else:
            codes = required
        return has_perm_code(user, *codes)


class IsOwnerOrManager(BasePermission):
    """
    Object-level permission:
      - Baslyk / superusers or users with `view.manager_permissions` always pass.
      - Otherwise passes if user matches `view.owner_field` (default "staff"),
        `created_by`, or is in `assigned_to` M2M.
    """

    def has_object_permission(self, request, view, obj):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if getattr(user, "is_baslyk", False):
            return True

        manager_perms = getattr(view, "manager_permissions", ())
        if manager_perms and has_perm_code(user, *manager_perms):
            return True

        owner_field = getattr(view, "owner_field", "staff")
        if hasattr(obj, f"{owner_field}_id") and getattr(obj, f"{owner_field}_id") == user.id:
            return True
        if getattr(obj, "created_by_id", None) == user.id:
            return True
        if hasattr(obj, "assigned_to") and obj.assigned_to.filter(id=user.id).exists():
            return True
        return False
