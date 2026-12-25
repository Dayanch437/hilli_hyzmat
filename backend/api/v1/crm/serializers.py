from rest_framework import serializers

from api.v1.hr.serializers import StaffBriefSerializer
from crm.models import Delivery, Lead
from users.models import Staff


class LeadSerializer(serializers.ModelSerializer):
    assigned_to = StaffBriefSerializer(read_only=True)
    assigned_to_id = serializers.PrimaryKeyRelatedField(
        queryset=Staff.objects.filter(is_active=True),
        source="assigned_to",
        required=False,
        allow_null=True,
        write_only=True,
    )
    created_by = StaffBriefSerializer(read_only=True)

    class Meta:
        model = Lead
        fields = (
            "id",
            "name",
            "phone",
            "company_name",
            "source",
            "stage",
            "tiger_client_ref",
            "tiger_client_code",
            "assigned_to",
            "assigned_to_id",
            "notes",
            "next_follow_up",
            "created_by",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "created_by", "created_at", "updated_at")


class DeliverySerializer(serializers.ModelSerializer):
    assigned_staff = StaffBriefSerializer(many=True, read_only=True)
    assigned_staff_ids = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=Staff.objects.filter(is_active=True),
        source="assigned_staff",
        required=False,
        write_only=True,
    )
    created_by = StaffBriefSerializer(read_only=True)

    class Meta:
        model = Delivery
        fields = (
            "id",
            "tiger_invoice_ref",
            "tiger_fiche_no",
            "customer_name",
            "customer_phone",
            "delivery_address",
            "warehouse_nr",
            "status",
            "assigned_staff",
            "assigned_staff_ids",
            "picked_up_at",
            "delivered_at",
            "note",
            "created_by",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "picked_up_at", "delivered_at", "created_by", "created_at", "updated_at")

    def validate_tiger_invoice_ref(self, value):
        if self.instance is not None and value != self.instance.tiger_invoice_ref:
            raise serializers.ValidationError("The invoice of an existing delivery cannot be changed.")
        qs = Delivery.objects.filter(tiger_invoice_ref=value)
        if self.instance is not None:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("An active delivery already exists for this Logo Tiger invoice.")
        return value
