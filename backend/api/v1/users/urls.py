from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    ChangePasswordView,
    LoginView,
    LogoutView,
    MeView,
    PermissionListView,
    RefreshTokenView,
    RoleViewSet,
    StaffPermissionUpdateView,
    StaffViewSet,
)

router = DefaultRouter()
router.register("roles", RoleViewSet, basename="role")
router.register("staff", StaffViewSet, basename="staff")

urlpatterns = [
    path("login/", LoginView.as_view(), name="auth-login"),
    path("refresh/", RefreshTokenView.as_view(), name="auth-refresh"),
    path("logout/", LogoutView.as_view(), name="auth-logout"),
    path("me/", MeView.as_view(), name="auth-me"),
    path("change-password/", ChangePasswordView.as_view(), name="auth-change-password"),
    path("permissions/", PermissionListView.as_view(), name="permission-list"),
    path(
        "staff/<int:pk>/permissions/",
        StaffPermissionUpdateView.as_view(),
        name="staff-permissions",
    ),
    path("", include(router.urls)),
]
