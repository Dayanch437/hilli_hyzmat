from drf_spectacular.contrib.rest_framework_simplejwt import SimpleJWTScheme
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import AuthenticationFailed

PANEL_DISABLED_MESSAGE = "Bu panel wagtlaýynça ýapyk"


class StaffJWTAuthentication(JWTAuthentication):
    """JWT auth that also locks out staff whose every role was switched off by Baslyk."""

    def get_user(self, validated_token):
        user = super().get_user(validated_token)
        if not user.is_session_valid(validated_token):
            raise AuthenticationFailed("Session has ended.", code="session_ended")
        if user.is_locked_out:
            raise AuthenticationFailed(PANEL_DISABLED_MESSAGE, code="panel_disabled")
        user.touch()
        return user


class StaffJWTScheme(SimpleJWTScheme):
    target_class = "users.authentication.StaffJWTAuthentication"
