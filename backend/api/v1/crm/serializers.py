from rest_framework import serializers

from api.v1.hr.serializers import StaffBriefSerializer
from crm.models import Lead, Order, OrderItem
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


class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = (
            "id",
            "tiger_item_ref",
            "item_code",
            "item_name",
            "quantity",
            "unit",
            "unit_price",
            "line_total",
        )
        read_only_fields = ("id", "line_total")


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, required=False)
    salesperson = StaffBriefSerializer(read_only=True)
    salesperson_id = serializers.PrimaryKeyRelatedField(
        queryset=Staff.objects.filter(is_active=True),
        source="salesperson",
        required=False,
        allow_null=True,
        write_only=True,
    )
    delivery_staff = StaffBriefSerializer(many=True, read_only=True)
    delivery_staff_ids = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=Staff.objects.filter(is_active=True),
        source="delivery_staff",
        required=False,
        write_only=True,
    )

    class Meta:
        model = Order
        fields = (
            "id",
            "order_number",
            "customer_name",
            "customer_phone",
            "tiger_client_ref",
            "tiger_client_code",
            "warehouse_nr",
            "currency",
            "status",
            "tiger_invoice_no",
            "salesperson",
            "salesperson_id",
            "delivery_staff",
            "delivery_staff_ids",
            "delivery_address",
            "note",
            "total_amount",
            "items",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "order_number", "total_amount", "created_at", "updated_at")

    def create(self, validated_data):
        items_data = validated_data.pop("items", [])
        delivery_staff = validated_data.pop("delivery_staff", [])
        order = Order.objects.create(**validated_data)
        if delivery_staff:
            order.delivery_staff.set(delivery_staff)
        for item_data in items_data:
            OrderItem.objects.create(order=order, **item_data)
        order.recalculate_total()
        return order

    def update(self, instance, validated_data):
        items_data = validated_data.pop("items", None)
        delivery_staff = validated_data.pop("delivery_staff", None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        if delivery_staff is not None:
            instance.delivery_staff.set(delivery_staff)
        if items_data is not None:
            instance.items.all().delete()
            for item_data in items_data:
                OrderItem.objects.create(order=instance, **item_data)
            instance.recalculate_total()
        return instance


class MarkEnteredSerializer(serializers.Serializer):
    tiger_invoice_no = serializers.CharField(max_length=64)
