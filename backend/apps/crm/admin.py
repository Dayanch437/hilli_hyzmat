from django.contrib import admin

from .models import Delivery, Lead


@admin.register(Lead)
class LeadAdmin(admin.ModelAdmin):
    list_display = ("name", "phone", "company_name", "source", "stage", "assigned_to", "next_follow_up", "is_deleted")
    list_filter = ("stage", "source", "is_deleted")
    search_fields = ("name", "phone", "company_name", "tiger_client_code")
    autocomplete_fields = ("assigned_to",)


@admin.register(Delivery)
class DeliveryAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "tiger_fiche_no",
        "tiger_invoice_ref",
        "customer_name",
        "customer_phone",
        "status",
        "picked_up_at",
        "delivered_at",
        "is_deleted",
    )
    list_filter = ("status", "warehouse_nr", "is_deleted")
    search_fields = ("tiger_fiche_no", "customer_name", "customer_phone", "delivery_address")
    filter_horizontal = ("assigned_staff",)
