"""Formatting and error handling shared by the Saýlan app endpoints."""

from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from tiger.client import TigerConnectionError


def short_time(value) -> str:
    """16:00 for today, 24.12 16:00 for any other day."""
    if value is None:
        return ""
    local = timezone.localtime(value)
    same_day = local.date() == timezone.localdate()
    return local.strftime("%H:%M" if same_day else "%d.%m %H:%M")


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
        return super().handle_exception(exc)
