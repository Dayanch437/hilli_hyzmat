"""Paths exactly as the Saýlan app calls them: no trailing slash."""

from django.urls import path

from . import auth, boss, cashier, chat, delivery, directives, home, seller, warehouse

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
    path("inventory", seller.InventoryView.as_view(), name="app-inventory"),
    path("inventory/<str:code>", seller.InventoryItemView.as_view(), name="app-inventory-item"),
    path("seller/dashboard", seller.DashboardView.as_view(), name="app-seller-dashboard"),
    path("seller/sales", seller.SalesView.as_view(), name="app-seller-sales"),
    path("seller/quick-lead", seller.QuickLeadView.as_view(), name="app-quick-lead"),
    path("seller/customers", seller.CustomerVisitView.as_view(), name="app-seller-customers"),
    path("cashier/dashboard", cashier.DashboardView.as_view(), name="app-cashier-dashboard"),
    path(
        "cashier/pending-payments",
        cashier.PendingPaymentsView.as_view(),
        name="app-pending-payments",
    ),
    path("cashier/payments/manual", cashier.ManualPaymentView.as_view(), name="app-manual-payment"),
    path(
        "cashier/payments/<int:pk>/accept", cashier.AcceptView.as_view(), name="app-payment-accept"
    ),
    path(
        "cashier/payments/<int:pk>/confirm",
        cashier.ConfirmView.as_view(),
        name="app-payment-confirm",
    ),
    path(
        "cashier/payments/<int:pk>/reject", cashier.RejectView.as_view(), name="app-payment-reject"
    ),
    path("cashier/transactions", cashier.TransactionsView.as_view(), name="app-transactions"),
    path("cashier/x-report", cashier.XReportView.as_view(), name="app-x-report"),
    path("cashier/z-report", cashier.ZReportView.as_view(), name="app-z-report"),
    path("cashier/z-report/close", cashier.CloseZReportView.as_view(), name="app-z-report-close"),
    path("warehouse/dashboard", warehouse.DashboardView.as_view(), name="app-warehouse-dashboard"),
    path("warehouse/loading", warehouse.LoadingView.as_view(), name="app-loading"),
    path(
        "warehouse/loading/<int:pk>/checklist",
        warehouse.ChecklistView.as_view(),
        name="app-loading-checklist",
    ),
    path(
        "warehouse/loading/<int:pk>/dispatch",
        warehouse.DispatchView.as_view(),
        name="app-loading-dispatch",
    ),
    path(
        "warehouse/orders/<int:pk>/prepare",
        warehouse.PrepareView.as_view(),
        name="app-order-prepare",
    ),
    path("delivery/dashboard", delivery.DashboardView.as_view(), name="app-delivery-dashboard"),
    path("delivery/orders", delivery.OrdersView.as_view(), name="app-delivery-orders"),
    path("delivery/orders/<int:pk>/step", delivery.StepView.as_view(), name="app-delivery-step"),
    path(
        "delivery/orders/<int:pk>/complete",
        delivery.CompleteView.as_view(),
        name="app-delivery-complete",
    ),
    path(
        "delivery/orders/<int:pk>/signature",
        delivery.SignatureView.as_view(),
        name="app-delivery-signature",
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
