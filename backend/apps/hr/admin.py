from django.contrib import admin

from .models import ChecklistTemplate, Task


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
    list_display = (
        "title",
        "get_assignees",
        "status",
        "is_public",
        "deadline",
        "taken_at",
        "finished_at",
        "created_at",
        "is_deleted",
    )
    list_filter = ("status", "is_public", "is_deleted", "assigned_to")
    search_fields = ("title", "description", "assigned_to__username")
    filter_horizontal = ("assigned_to",)

    def get_queryset(self, request):
        return super().get_queryset(request).prefetch_related("assigned_to")

    @admin.display(description="Assigned to")
    def get_assignees(self, obj):
        return ", ".join(staff.username for staff in obj.assigned_to.all()) or "-"


@admin.register(ChecklistTemplate)
class ChecklistTemplateAdmin(admin.ModelAdmin):
    list_display = ("title", "panel", "phase", "deadline", "order", "is_active")
    list_filter = ("panel", "is_active")
    list_editable = ("order", "is_active")
