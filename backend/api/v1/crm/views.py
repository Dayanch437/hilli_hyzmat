from django.db.models import Q
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from api.v1.common.permissions import has_perm_code, has_role
from crm.enums import OrderStatus
from crm.models import Lead, Order
from users.enums import Roles
from .serializers import LeadSerializer, MarkEnteredSerializer, OrderSerializer


def _is_crm_manager(user) -> bool:
    return (
        getattr(user, "is_baslyk", False)
        or has_role(user, Roles.KOMMERSIAL_DIREKTOR)
        or has_perm_code(user, "crm.change_lead", "crm.change_order")
    )


class LeadViewSet(viewsets.ModelViewSet):
    queryset = Lead.objects.all()
    serializer_class = LeadSerializer
    permission_classes = (permissions.IsAuthenticated,)

    def get_queryset(self):
        user = self.request.user
        qs = Lead.objects.select_related("assigned_to", "created_by")
        if not _is_crm_manager(user):
            qs = qs.filter(Q(assigned_to=user) | Q(created_by=user))

        stage = self.request.query_params.get("stage")
        if stage:
            qs = qs.filter(stage=stage)

        source = self.request.query_params.get("source")
        if source:
            qs = qs.filter(source=source)

        search = (self.request.query_params.get("search") or "").strip()
        if search:
            qs = qs.filter(
                Q(name__icontains=search)
                | Q(phone__icontains=search)
                | Q(company_name__icontains=search)
                | Q(tiger_client_code__icontains=search)
            )
        return qs

    def perform_create(self, serializer):
        assigned_to = serializer.validated_data.get("assigned_to") or self.request.user
        serializer.save(
            assigned_to=assigned_to,
            created_by=self.request.user,
            updated_by=self.request.user,
        )

    def perform_update(self, serializer):
        serializer.save(updated_by=self.request.user)

    def perform_destroy(self, instance):
        instance.updated_by = self.request.user
        instance.save(update_fields=["updated_by", "updated_at"])
        instance.delete()


class OrderViewSet(viewsets.ModelViewSet):
    queryset = Order.objects.all()
    serializer_class = OrderSerializer
    permission_classes = (permissions.IsAuthenticated,)

    def get_queryset(self):
        user = self.request.user
        qs = Order.objects.select_related("salesperson", "created_by").prefetch_related(
            "items", "delivery_staff"
        )
        if not (_is_crm_manager(user) or has_role(user, Roles.OPERATOR_TIGER)):
            qs = qs.filter(
                Q(salesperson=user) | Q(created_by=user) | Q(delivery_staff=user)
            ).distinct()

        status_param = self.request.query_params.get("status")
        if status_param:
            qs = qs.filter(status=status_param)

        warehouse = self.request.query_params.get("warehouse_nr")
        if warehouse not in (None, ""):
            qs = qs.filter(warehouse_nr=int(warehouse))

        search = (self.request.query_params.get("search") or "").strip()
        if search:
            qs = qs.filter(
                Q(order_number__icontains=search)
                | Q(customer_name__icontains=search)
                | Q(customer_phone__icontains=search)
                | Q(tiger_invoice_no__icontains=search)
            )
        return qs

    def perform_create(self, serializer):
        salesperson = serializer.validated_data.get("salesperson") or self.request.user
        serializer.save(
            salesperson=salesperson,
            created_by=self.request.user,
            updated_by=self.request.user,
        )

    def perform_update(self, serializer):
        serializer.save(updated_by=self.request.user)

    def perform_destroy(self, instance):
        instance.updated_by = self.request.user
        instance.save(update_fields=["updated_by", "updated_at"])
        instance.delete()

    @action(detail=True, methods=["post"])
    def submit(self, request, pk=None):
        order = self.get_object()
        if order.status != OrderStatus.DRAFT:
            return Response(
                {"detail": f"Only draft orders can be submitted (current: '{order.status}')."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        order.status = OrderStatus.PENDING_TIGER
        order.updated_by = request.user
        order.save(update_fields=["status", "updated_by", "updated_at"])
        return Response(self.get_serializer(order).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"], url_path="mark-entered")
    def mark_entered(self, request, pk=None):
        if not (_is_crm_manager(request.user) or has_role(request.user, Roles.OPERATOR_TIGER)):
            return Response(
                {"detail": "Only Operator Tiger or managers can mark orders as entered in Logo Tiger."},
                status=status.HTTP_403_FORBIDDEN,
            )
        order = self.get_object()
        serializer = MarkEnteredSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order.tiger_invoice_no = serializer.validated_data["tiger_invoice_no"]
        order.status = (
            OrderStatus.IN_DELIVERY if order.delivery_staff.exists() else OrderStatus.ENTERED_IN_TIGER
        )
        order.updated_by = request.user
        order.save(update_fields=["tiger_invoice_no", "status", "updated_by", "updated_at"])
        return Response(self.get_serializer(order).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"])
    def deliver(self, request, pk=None):
        order = self.get_object()
        is_delivery_member = order.delivery_staff.filter(id=request.user.id).exists()
        if not (_is_crm_manager(request.user) or is_delivery_member or has_role(request.user, Roles.SURUJI, Roles.YUKCI)):
            return Response(
                {"detail": "Only assigned delivery staff or managers can mark orders delivered."},
                status=status.HTTP_403_FORBIDDEN,
            )
        order.status = OrderStatus.DELIVERED
        order.updated_by = request.user
        order.save(update_fields=["status", "updated_by", "updated_at"])
        return Response(self.get_serializer(order).data, status=status.HTTP_200_OK)
