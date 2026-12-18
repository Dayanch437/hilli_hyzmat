from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import Role, Staff


@admin.register(Role)
class RoleAdmin(admin.ModelAdmin):
    list_display = ("name",)
    search_fields = ("name",)


@admin.register(Staff)
class StaffAdmin(UserAdmin):
    list_display = ("username", "email", "get_roles", "is_staff", "is_active")
    list_filter = ("roles", "is_staff", "is_active")
    filter_horizontal = ("roles", "groups", "user_permissions")
    fieldsets = UserAdmin.fieldsets + (
        ("Roles", {"fields": ("roles",)}),
    )
    add_fieldsets = UserAdmin.add_fieldsets + (
        ("Roles", {"fields": ("roles",)}),
    )

    def get_queryset(self, request):
        return super().get_queryset(request).prefetch_related("roles")

    @admin.display(description="Roles")
    def get_roles(self, obj):
        return ", ".join(role.name for role in obj.roles.all()) or "-"
