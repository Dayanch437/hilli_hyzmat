from functools import wraps

from django.http import JsonResponse


def has_role(user, *role_names: str) -> bool:
    """Return True if an authenticated user is a superuser or holds any of role_names."""
    if not user or not user.is_authenticated:
        return False
    if user.is_superuser:
        return True
    return user.roles.filter(name__in=role_names).exists()


def roles_required(*role_names: str):
    """Decorator enforcing that request.user holds at least one of the given roles."""

    def decorator(view_func):
        @wraps(view_func)
        def _wrapped(request, *args, **kwargs):
            if not request.user.is_authenticated:
                return JsonResponse({"detail": "Authentication required."}, status=401)
            if not has_role(request.user, *role_names):
                return JsonResponse({"detail": "Permission denied."}, status=403)
            return view_func(request, *args, **kwargs)

        return _wrapped

    return decorator
