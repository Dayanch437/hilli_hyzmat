from django.contrib import admin

from .models import Delivery, Lead, Order, Vehicle, VehicleIssue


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


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    """Read-only: orders change only through the panels, which check every step."""

    list_display = ("code", "item_name", "amount", "status", "seller", "cashier", "driver", "created_at")
    list_filter = ("status", "payment_method", "source")
    search_fields = ("id", "customer_name", "customer_phone", "item_code", "item_name")

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(Vehicle)
class VehicleAdmin(admin.ModelAdmin):
    list_display = ("name", "plate", "driver")
    autocomplete_fields = ("driver",)


@admin.register(VehicleIssue)
class VehicleIssueAdmin(admin.ModelAdmin):
    list_display = ("title", "vehicle", "reported_by", "is_tools", "created_at", "is_resolved")
    list_filter = ("is_resolved", "is_tools")
    list_editable = ("is_resolved",)
