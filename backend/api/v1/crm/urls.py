from django.urls import include, path
from rest_framework.routers import DefaultRouter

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
    path("", include(router.urls)),
]
