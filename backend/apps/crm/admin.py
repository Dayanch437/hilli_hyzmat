from django.contrib import admin

from .models import Lead, Order, OrderItem


@admin.register(Lead)
class LeadAdmin(admin.ModelAdmin):
    list_display = ("name", "phone", "company_name", "source", "stage", "assigned_to", "next_follow_up", "is_deleted")
    list_filter = ("stage", "source", "is_deleted")
    search_fields = ("name", "phone", "company_name", "tiger_client_code")
    autocomplete_fields = ("assigned_to",)


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = ("line_total",)


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = (
        "order_number",
        "customer_name",
        "warehouse_nr",
        "currency",
        "total_amount",
        "status",
        "salesperson",
        "tiger_invoice_no",
        "is_deleted",
    )
    list_filter = ("status", "currency", "warehouse_nr", "is_deleted")
    search_fields = ("order_number", "customer_name", "customer_phone", "tiger_client_code", "tiger_invoice_no")
    autocomplete_fields = ("salesperson",)
    filter_horizontal = ("delivery_staff",)
    inlines = (OrderItemInline,)
