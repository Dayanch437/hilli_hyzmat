from django.conf import settings
from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import permissions, serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import AccessToken

from api.v1.users.serializers import resolve_login_name
from users.authentication import PANEL_DISABLED_MESSAGE
from users.enums import Panel
from users.models import Staff
from users.phones import format_phone

PANEL_TITLES = {
    Panel.BOSS: "Eýesi / Başlyk",
    Panel.KOMMERSIYA_DIR: "Kommersiýa Direktory",
    Panel.LOGISTIKACY: "Logistika we Import Müdiri",
    Panel.SKLADCY: "Skladçy",
    Panel.SATYJY: "Satyjy",
    Panel.KASSIR: "Kassir",
    Panel.BUHGALTER: "Buhgalter",
    Panel.ELTIP_BERIJI: "Eltip beriji / Ussa",
    Panel.HR: "Otdel Kadr",
    Panel.TIGER_OPERATOR: "Logo Tiger operatory",
    Panel.UPJUNCILIK: "Satyn alyş we Üpjünçilik Müdiri",
}


def display_name(staff: Staff) -> str:
    return staff.get_full_name() or staff.username


def auth_user_payload(staff: Staff) -> dict | None:
    """`AuthUser` of the app, or None when none of the person's roles has a panel."""
    panels = staff.get_panels()
    if not panels:
        return None
    panel = panels[0]  # Baslyk gets every panel and BOSS is always first
    return {
        "id": str(staff.pk),
        "name": display_name(staff),
        "role": panel,
        "avatar": None,
        "phone": format_phone(staff.phone_number),
        "titleTm": PANEL_TITLES[panel],
        # Extra fields the app may start using
        "panels": panels,
        "permissions": staff.get_access(),
        "mustChangePassword": staff.must_change_password,
    }


def error(message: str, code: int, reason: str) -> Response:
    return Response({"success": False, "detail": message, "code": reason}, status=code)


class LoginInput(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField(trim_whitespace=False)


class ChangePasswordInput(serializers.Serializer):
    currentPassword = serializers.CharField(trim_whitespace=False)
    newPassword = serializers.CharField(trim_whitespace=False)

    def validate_currentPassword(self, value):
        if not self.context["request"].user.check_password(value):
            raise serializers.ValidationError("Häzirki parol nädogry.")
        return value

    def validate_newPassword(self, value):
        validate_password(value, user=self.context["request"].user)
        return value


@extend_schema(tags=["App: Auth"])
class LoginView(APIView):
    permission_classes = (permissions.AllowAny,)
    authentication_classes = ()

    @extend_schema(request=LoginInput, responses={200: OpenApiTypes.OBJECT})
    def post(self, request):
        data = LoginInput(data=request.data)
        data.is_valid(raise_exception=True)
        staff = authenticate(
            request,
            username=resolve_login_name(data.validated_data["username"]),
            password=data.validated_data["password"],
        )
        if staff is None:
            return error("Telefon belgi ýa-da parol nädogry", 401, "invalid_credentials")
        if staff.is_locked_out:
            return error(PANEL_DISABLED_MESSAGE, status.HTTP_403_FORBIDDEN, "panel_disabled")
        user = auth_user_payload(staff)
        if user is None:
            return error("Siziň rolyňyz üçin panel ýok", status.HTTP_403_FORBIDDEN, "no_panel")

        token = AccessToken.for_user(staff)
        token.set_exp(lifetime=settings.APP_TOKEN_LIFETIME)
        token["epoch"] = staff.session_epoch
        return Response({"success": True, "token": str(token), "user": user})


@extend_schema(tags=["App: Auth"])
class MeView(APIView):
    @extend_schema(responses={200: OpenApiTypes.OBJECT})
    def get(self, request):
        user = auth_user_payload(request.user)
        if user is None:
            return error("Siziň rolyňyz üçin panel ýok", status.HTTP_403_FORBIDDEN, "no_panel")
        return Response(user)


@extend_schema(tags=["App: Auth"])
class ChangePasswordView(APIView):
    """Changes the password and signs the person out on every other device."""

    @extend_schema(request=ChangePasswordInput, responses={200: OpenApiTypes.OBJECT})
    def post(self, request):
        data = ChangePasswordInput(data=request.data, context={"request": request})
        data.is_valid(raise_exception=True)
        staff = request.user
        staff.set_password(data.validated_data["newPassword"])
        staff.must_change_password = False
        staff.save(update_fields=["password", "must_change_password"])
        staff.end_sessions(keep=request.auth["jti"])
        return Response({"success": True, "message": "Parol üstünlikli täzelendi"})


@extend_schema(tags=["App: Auth"])
class RevokeOtherSessionsView(APIView):
    @extend_schema(request=None, responses={200: OpenApiTypes.OBJECT})
    def post(self, request):
        request.user.end_sessions(keep=request.auth["jti"])
        return Response({"success": True, "message": "Beýleki sessiýalar ýapyldy"})
