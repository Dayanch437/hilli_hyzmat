"""Formatting and error handling shared by the Saýlan app endpoints."""

from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.exceptions import APIException
from rest_framework.response import Response
from rest_framework.views import APIView

from api.v1.common.permissions import has_access
from crm.models import OrderConflict
from tiger.client import TigerConnectionError
from users.enums import AccessKey


def short_time(value) -> str:
    """16:00 for today, 24.12 16:00 for any other day."""
    if value is None:
        return ""
    local = timezone.localtime(value)
    same_day = local.date() == timezone.localdate()
    return local.strftime("%H:%M" if same_day else "%d.%m %H:%M")


def money(value) -> int | float:
    """Whole amounts without decimals: the app prints numbers exactly as they arrive."""
    number = round(float(value or 0), 2)
    return int(number) if number.is_integer() else number


def tmt(value) -> str:
    return f"{round(float(value)):,}".replace(",", " ") + " TMT"


def percent(part, total) -> float:
    return round(100 * float(part) / float(total), 1) if total else 0


COSTED_ENOUGH = 0.9


def gross_profit(revenue: float, cost: float, costed: float) -> float | None:
    """
    Sales minus cost of goods. None while Tiger has no cost for more than a tenth of the
    sales: the difference would look like pure profit.
    """
    if revenue <= 0:
        return revenue - cost
    return revenue - cost if costed >= COSTED_ENOUGH * revenue else None


class PanelAccess(permissions.BasePermission):
    """
    Needs the view's `panel` and its `read_access` switches; saving also needs
    `write_access` (createEdit unless the view says otherwise). Baslyk passes.
    """

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated or view.panel not in user.get_panels():
            return False
        keys = tuple(getattr(view, "read_access", ()))
        if request.method not in permissions.SAFE_METHODS:
            keys += tuple(getattr(view, "write_access", (AccessKey.CREATE_EDIT,)))
        return has_access(user, *keys)


class AppView(APIView):
    def read(self, serializer_class, **kwargs) -> dict:
        serializer = serializer_class(data=self.request.data, **kwargs)
        serializer.is_valid(raise_exception=True)
        return serializer.validated_data

    def handle_exception(self, exc):
        if isinstance(exc, TigerConnectionError):
            # Never answer with zeros: "no sales" and "Tiger is down" must look different
            return Response(
                {"detail": "Logo Tiger bilen baglanyşyk ýok.", "code": "tiger_unavailable"},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        if isinstance(exc, OrderConflict):
            return Response(
                {"success": False, "detail": f"Sargydyň ýagdaýy eýýäm üýtgedi. {exc}",
                 "code": "order_state"},
                status=status.HTTP_409_CONFLICT,
            )
        response = super().handle_exception(exc)
        if response.status_code == status.HTTP_409_CONFLICT and isinstance(response.data, dict):
            # The app reads the reason of a refusal from `code`
            response.data.setdefault("code", getattr(exc, "default_code", "conflict"))
        return response


class NotAvailable(APIException):
    """The app offers it but nothing real stands behind it, so never answer "success"."""

    status_code = status.HTTP_409_CONFLICT
    default_code = "not_available"


class AlreadyDecided(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "Bu sorag eýýäm çözüldi."
    default_code = "already_decided"


class UnavailableView(AppView):
    """Base for actions that are not possible yet; subclasses set `panel` and `reason`."""

    permission_classes = (PanelAccess,)
    write_access = ()
    reason = ""

    def refuse(self, request, *args, **kwargs):
        return Response(
            {"success": False, "detail": self.reason, "message": self.reason,
             "code": "not_available"},
            status=status.HTTP_409_CONFLICT,
        )
