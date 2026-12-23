from django.contrib import admin

from .models import Chat, Message


@admin.register(Chat)
class ChatAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "is_group", "updated_at", "is_deleted")
    list_filter = ("is_group", "is_deleted")
    search_fields = ("name",)
    filter_horizontal = ("participants",)


@admin.register(Message)
class MessageAdmin(admin.ModelAdmin):
    list_display = ("id", "chat", "sender", "short_text", "created_at", "is_deleted")
    list_filter = ("is_deleted", "created_at")
    search_fields = ("text", "sender__username")
    autocomplete_fields = ("sender",)

    @admin.display(description="Text")
    def short_text(self, obj):
        return obj.text[:60]
