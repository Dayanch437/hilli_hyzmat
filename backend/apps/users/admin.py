from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import Role, Staff


@admin.register(Role)
class RoleAdmin(admin.ModelAdmin):
    list_display = ("name", "panel", "is_enabled")
    search_fields = ("name",)
    filter_horizontal = ("permissions",)


@admin.register(Staff)
class StaffAdmin(UserAdmin):
    list_display = ("username", "email", "phone_number", "get_roles", "is_staff", "is_active")
    list_filter = ("roles", "is_staff", "is_active")
    filter_horizontal = ("roles", "groups", "user_permissions")
    fieldsets = UserAdmin.fieldsets + (
        ("Profile & Roles", {"fields": ("phone_number", "roles", "must_change_password", "tiger_salesman_ref", "tiger_account_code")}),
    )
    add_fieldsets = UserAdmin.add_fieldsets + (
        ("Profile & Roles", {"fields": ("phone_number", "roles", "must_change_password", "tiger_salesman_ref", "tiger_account_code")}),
    )

    def get_queryset(self, request):
        return super().get_queryset(request).prefetch_related("roles")

    @admin.display(description="Roles")
    def get_roles(self, obj):
        return ", ".join(role.name for role in obj.roles.all()) or "-"
