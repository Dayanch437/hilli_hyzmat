from django.contrib import admin

from .models import Attendance, LeaveRequest, NFCCard, NFCTapLog, WorkSchedule


@admin.register(NFCCard)
class NFCCardAdmin(admin.ModelAdmin):
    list_display = ("uid", "staff", "label", "is_active", "created_at", "is_deleted")
    list_filter = ("is_active", "is_deleted")
    search_fields = ("uid", "label", "staff__username")
    autocomplete_fields = ("staff",)


@admin.register(WorkSchedule)
class WorkScheduleAdmin(admin.ModelAdmin):
    list_display = ("name", "start_time", "end_time", "grace_minutes", "is_default", "is_deleted")
    list_filter = ("is_default", "is_deleted")
    search_fields = ("name",)
    filter_horizontal = ("staff_members",)


@admin.register(Attendance)
class AttendanceAdmin(admin.ModelAdmin):
    list_display = ("staff", "date", "status", "source", "check_in", "check_out", "is_deleted")
    list_filter = ("status", "source", "date", "is_deleted")
    search_fields = ("staff__username", "note")
    autocomplete_fields = ("staff", "schedule")


@admin.register(NFCTapLog)
class NFCTapLogAdmin(admin.ModelAdmin):
    list_display = ("uid", "card", "terminal", "action", "tapped_at")
    list_filter = ("action", "terminal", "tapped_at")
    search_fields = ("uid", "terminal", "card__staff__username")
    readonly_fields = ("tapped_at",)


@admin.register(LeaveRequest)
class LeaveRequestAdmin(admin.ModelAdmin):
    list_display = ("staff", "leave_type", "start_date", "end_date", "status", "reviewed_by", "is_deleted")
    list_filter = ("leave_type", "status", "is_deleted")
    search_fields = ("staff__username", "reason")
    autocomplete_fields = ("staff", "reviewed_by")
