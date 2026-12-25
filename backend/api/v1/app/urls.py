"""Paths exactly as the Saýlan app calls them: no trailing slash."""

from django.urls import path

from . import auth, boss, chat, directives, home

urlpatterns = [
    path("auth/login", auth.LoginView.as_view(), name="app-login"),
    path("auth/me", auth.MeView.as_view(), name="app-me"),
    path("auth/change-password", auth.ChangePasswordView.as_view(), name="app-change-password"),
    path(
        "auth/sessions/revoke-others",
        auth.RevokeOtherSessionsView.as_view(),
        name="app-revoke-others",
    ),
    path("boss/dashboard", home.BossDashboardView.as_view(), name="app-boss-dashboard"),
    path("sales/weekly", home.WeeklySalesView.as_view(), name="app-weekly-sales"),
    path("boss/directives", directives.BossDirectivesView.as_view(), name="app-boss-directives"),
    path("seller/directives", directives.MyDirectivesView.as_view(), name="app-my-directives"),
    path(
        "seller/directives/<int:pk>/status",
        directives.DirectiveStatusView.as_view(),
        name="app-directive-status",
    ),
    path(
        "seller/directives/<int:pk>/report",
        directives.DirectiveReportView.as_view(),
        name="app-directive-report",
    ),
    path("chat/channels", chat.ChannelListView.as_view(), name="app-chat-channels"),
    path(
        "chat/channels/<str:channel_id>/messages",
        chat.ChannelMessagesView.as_view(),
        name="app-chat-messages",
    ),
    path("boss/rbac/roles", boss.RoleListView.as_view(), name="app-roles"),
    path("boss/rbac/roles/<str:role_id>", boss.RoleDetailView.as_view(), name="app-role"),
    path(
        "boss/rbac/roles/<str:role_id>/toggle", boss.RoleToggleView.as_view(), name="app-role-toggle"
    ),
    path(
        "boss/rbac/roles/<str:role_id>/permissions",
        boss.RolePermissionsView.as_view(),
        name="app-role-permissions",
    ),
    path("boss/employees", boss.EmployeeListView.as_view(), name="app-employees"),
    path(
        "boss/employees/<int:pk>/toggle-status",
        boss.EmployeeToggleView.as_view(),
        name="app-employee-toggle",
    ),
    path(
        "boss/employees/<int:pk>/permissions",
        boss.EmployeePermissionsView.as_view(),
        name="app-employee-permissions",
    ),
    path(
        "boss/dashboard-config", boss.DashboardConfigView.as_view(), name="app-dashboard-config"
    ),
]
