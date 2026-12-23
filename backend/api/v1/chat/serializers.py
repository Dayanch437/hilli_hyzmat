from rest_framework import serializers

from api.v1.hr.serializers import StaffBriefSerializer
from chat.models import Chat, Message
from users.models import Staff


class MessageSerializer(serializers.ModelSerializer):
    sender = StaffBriefSerializer(read_only=True)
    read_by_ids = serializers.PrimaryKeyRelatedField(
        many=True, read_only=True, source="read_by"
    )

    class Meta:
        model = Message
        fields = ("id", "chat", "sender", "text", "read_by_ids", "created_at")
        read_only_fields = ("id", "chat", "sender", "read_by_ids", "created_at")


class ChatRoomSerializer(serializers.ModelSerializer):
    participants = StaffBriefSerializer(many=True, read_only=True)
    participant_ids = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=Staff.objects.filter(is_active=True),
        source="participants",
        write_only=True,
    )
    last_message = serializers.SerializerMethodField()
    unread_count = serializers.SerializerMethodField()

    class Meta:
        model = Chat
        fields = (
            "id",
            "name",
            "is_group",
            "participants",
            "participant_ids",
            "last_message",
            "unread_count",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "last_message", "unread_count", "created_at", "updated_at")

    def validate(self, attrs):
        is_group = attrs.get("is_group", False)
        name = (attrs.get("name") or "").strip()
        if is_group and not name:
            raise serializers.ValidationError({"name": "Group chats require a name."})
        return attrs

    def get_last_message(self, obj) -> dict | None:
        msg = obj.messages.select_related("sender").order_by("-created_at").first()
        if not msg:
            return None
        return {
            "id": msg.id,
            "sender": msg.sender.username,
            "text": msg.text,
            "created_at": msg.created_at.isoformat(),
        }

    def get_unread_count(self, obj) -> int:
        request = self.context.get("request")
        if not request or not request.user.is_authenticated:
            return 0
        return obj.messages.exclude(read_by=request.user).count()
