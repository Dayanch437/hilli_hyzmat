from django.urls import path

from .views import (
    AlertsView,
    CashflowDashboardView,
    ClientBalancesView,
    SalesDashboardView,
    StockListView,
    TigerStaffLedgerView,
    TigerStaffListView,
)

urlpatterns = [
    path("dashboard/cashflow/", CashflowDashboardView.as_view(), name="tiger-cashflow"),
    path("dashboard/sales/", SalesDashboardView.as_view(), name="tiger-sales"),
    path("stock/", StockListView.as_view(), name="tiger-stock"),
    path("clients/balances/", ClientBalancesView.as_view(), name="tiger-clients"),
    path("alerts/", AlertsView.as_view(), name="tiger-alerts"),
    path("staff/", TigerStaffListView.as_view(), name="tiger-staff"),
    path("staff/<str:account_code>/ledger/", TigerStaffLedgerView.as_view(), name="tiger-staff-ledger"),
]
