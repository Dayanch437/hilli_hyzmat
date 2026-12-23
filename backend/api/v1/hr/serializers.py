from rest_framework import serializers

from hr.models import Task
from users.models import Staff


class StaffBriefSerializer(serializers.ModelSerializer):
    class Meta:
        model = Staff
        fields = ("id", "username", "first_name", "last_name", "phone_number")
        read_only_fields = fields


class TaskSerializer(serializers.ModelSerializer):
    assigned_to = StaffBriefSerializer(many=True, read_only=True)
    assigned_to_ids = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=Staff.objects.filter(is_active=True),
        source="assigned_to",
        required=False,
        write_only=True,
    )
    created_by = StaffBriefSerializer(read_only=True)

    class Meta:
        model = Task
        fields = (
            "id",
            "title",
            "description",
            "status",
            "taken_at",
            "finished_at",
            "deadline",
            "is_public",
            "assigned_to",
            "assigned_to_ids",
            "created_by",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "created_by", "created_at", "updated_at")

    def validate(self, attrs):
        taken_at = attrs.get("taken_at", getattr(self.instance, "taken_at", None))
        finished_at = attrs.get("finished_at", getattr(self.instance, "finished_at", None))
        if taken_at and finished_at and finished_at < taken_at:
            raise serializers.ValidationError(
                {"finished_at": "Finished time cannot be earlier than taken time."}
            )
        return attrs
