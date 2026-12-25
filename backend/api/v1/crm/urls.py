from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .tiger_queue import (
    TigerContractEnteredView,
    TigerContractQueueView,
    TigerCustomerEnteredView,
    TigerCustomerQueueView,
    TigerFinanceEnteredView,
    TigerFinanceQueueView,
    TigerMovementEnteredView,
    TigerMovementQueueView,
    TigerPriceEnteredView,
    TigerPriceQueueView,
    TigerQueueEnteredView,
    TigerQueueView,
)
from .views import (
    DeliveryViewSet,
    LeadViewSet,
    TigerInvoiceDetailView,
    TigerInvoiceListView,
)

router = DefaultRouter()
router.register("leads", LeadViewSet, basename="lead")
router.register("deliveries", DeliveryViewSet, basename="delivery")

urlpatterns = [
    path("tiger-invoices/", TigerInvoiceListView.as_view(), name="crm-tiger-invoices"),
    path(
        "tiger-invoices/<int:invoice_ref>/",
        TigerInvoiceDetailView.as_view(),
        name="crm-tiger-invoice-detail",
    ),
    path(
        "tiger-queue/movements/", TigerMovementQueueView.as_view(), name="tiger-queue-movements"
    ),
    path(
        "tiger-queue/movements/<int:pk>/entered/",
        TigerMovementEnteredView.as_view(),
        name="tiger-queue-movement-entered",
    ),
    path("tiger-queue/finance/", TigerFinanceQueueView.as_view(), name="tiger-queue-finance"),
    path(
        "tiger-queue/finance/<int:pk>/entered/",
        TigerFinanceEnteredView.as_view(),
        name="tiger-queue-finance-entered",
    ),
    path("tiger-queue/prices/", TigerPriceQueueView.as_view(), name="tiger-queue-prices"),
    path(
        "tiger-queue/prices/<int:pk>/entered/",
        TigerPriceEnteredView.as_view(),
        name="tiger-queue-price-entered",
    ),
    path("tiger-queue/customers/", TigerCustomerQueueView.as_view(), name="tiger-queue-customers"),
    path(
        "tiger-queue/customers/<int:pk>/entered/",
        TigerCustomerEnteredView.as_view(),
        name="tiger-queue-customer-entered",
    ),
    path("tiger-queue/contracts/", TigerContractQueueView.as_view(), name="tiger-queue-contracts"),
    path(
        "tiger-queue/contracts/<int:pk>/entered/",
        TigerContractEnteredView.as_view(),
        name="tiger-queue-contract-entered",
    ),
    path("tiger-queue/", TigerQueueView.as_view(), name="tiger-queue"),
    path(
        "tiger-queue/<int:pk>/entered/", TigerQueueEnteredView.as_view(), name="tiger-queue-entered"
    ),
    path("", include(router.urls)),
]
