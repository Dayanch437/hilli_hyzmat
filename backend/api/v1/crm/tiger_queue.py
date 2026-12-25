"""Sales made in the app that somebody still has to type into Logo Tiger."""

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import permissions, serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from api.v1.common.permissions import has_access, has_role
from crm.enums import OrderStatus
from crm.models import FinanceEntry, Order, StockMovement
from users.enums import AccessKey, Roles


class IsTigerOperator(permissions.BasePermission):
    def has_permission(self, request, view):
        return has_role(request.user, Roles.OPERATOR_TIGER) or has_access(
            request.user, AccessKey.LOGO_TIGER_ERP
        )


class EnteredInput(serializers.Serializer):
    fiche_no = serializers.CharField(max_length=64)


def queue_payload(order: Order) -> dict:
    return {
        "id": order.pk,
        "code": order.code,
        "paid_at": order.paid_at,
        "seller": str(order.seller),
        "tiger_salesman_ref": order.seller.tiger_salesman_ref,
        "cashier": str(order.cashier),
        "customer_name": order.customer_name,
        "customer_phone": order.customer_phone,
        "item_code": order.item_code,
        "item_name": order.item_name,
        "unit": order.unit,
        "quantity": order.quantity,
        "unit_price": order.unit_price,
        "amount": order.amount,
        "payment_method": order.payment_method,
        "tiger_fiche_no": order.tiger_fiche_no,
        "tiger_entered_at": order.tiger_entered_at,
    }


@extend_schema(tags=["CRM Tiger queue"], responses={200: OpenApiTypes.OBJECT})
class TigerQueueView(APIView):
    permission_classes = (IsTigerOperator,)

    def get(self, request):
        """Paid sales not in Tiger yet, oldest first. `?entered=true` shows finished ones."""
        entered = request.query_params.get("entered") in ("true", "1")
        orders = (
            Order.objects.exclude(status__in=(OrderStatus.PENDING_PAYMENT, OrderStatus.REJECTED))
            .filter(tiger_entered_at__isnull=not entered)
            .select_related("seller", "cashier")
            .order_by("-tiger_entered_at" if entered else "paid_at")
        )
        return Response({"count": orders.count(), "results": [queue_payload(o) for o in orders[:200]]})


@extend_schema(tags=["CRM Tiger queue"], responses={200: OpenApiTypes.OBJECT})
class TigerQueueEnteredView(APIView):
    permission_classes = (IsTigerOperator,)

    @extend_schema(request=EnteredInput)
    @transaction.atomic
    def post(self, request, pk: int):
        data = EnteredInput(data=request.data)
        data.is_valid(raise_exception=True)
        paid = Order.objects.exclude(
            status__in=(OrderStatus.PENDING_PAYMENT, OrderStatus.REJECTED)
        )
        order = get_object_or_404(paid.select_for_update(), pk=pk)
        if order.tiger_entered_at is not None:
            return Response(
                {"detail": f"Already entered as {order.tiger_fiche_no}."},
                status=status.HTTP_409_CONFLICT,
            )
        order.tiger_entered_at = timezone.now()
        order.tiger_entered_by = request.user
        order.tiger_fiche_no = data.validated_data["fiche_no"]
        order.save(
            update_fields=["tiger_entered_at", "tiger_entered_by", "tiger_fiche_no", "updated_at"]
        )
        return Response(queue_payload(order))


def movement_payload(movement: StockMovement) -> dict:
    return {
        "id": movement.pk,
        "code": movement.code,
        "direction": "in" if movement.is_inbound else "out",
        "item_code": movement.item_code,
        "item_name": movement.item_name,
        "quantity": movement.quantity,
        "source": movement.source,
        "waybill_no": movement.waybill_no,
        "created_by": str(movement.created_by),
        "created_at": movement.created_at,
        "tiger_fiche_no": movement.tiger_fiche_no,
        "tiger_entered_at": movement.tiger_entered_at,
    }


def finance_payload(entry: FinanceEntry) -> dict:
    return {
        "id": entry.pk,
        "code": entry.code,
        "kind": entry.kind,
        "amount": entry.amount,
        "description": entry.description,
        "counterparty": entry.counterparty,
        "category": entry.category,
        "account": entry.account,
        "to_account": entry.to_account,
        "payment_type": entry.payment_type,
        "staff_account": entry.staff_account,
        "created_by": str(entry.created_by),
        "created_at": entry.created_at,
        "tiger_fiche_no": entry.tiger_fiche_no,
        "tiger_entered_at": entry.tiger_entered_at,
    }


class QueueView(APIView):
    """Rows of `model` not in Tiger yet, oldest first; `?entered=true` shows finished ones."""

    permission_classes = (IsTigerOperator,)
    model = None
    payload = None

    @extend_schema(tags=["CRM Tiger queue"], responses={200: OpenApiTypes.OBJECT})
    def get(self, request):
        entered = request.query_params.get("entered") in ("true", "1")
        rows = (
            self.model.objects.filter(tiger_entered_at__isnull=not entered)
            .select_related("created_by")
            .order_by("-tiger_entered_at" if entered else "created_at")
        )
        return Response(
            {"count": rows.count(), "results": [type(self).payload(row) for row in rows[:200]]}
        )


class EnteredView(APIView):
    permission_classes = (IsTigerOperator,)
    model = None
    payload = None

    @extend_schema(
        tags=["CRM Tiger queue"], request=EnteredInput, responses={200: OpenApiTypes.OBJECT}
    )
    @transaction.atomic
    def post(self, request, pk: int):
        data = EnteredInput(data=request.data)
        data.is_valid(raise_exception=True)
        row = get_object_or_404(self.model.objects.select_for_update(), pk=pk)
        if row.tiger_entered_at is not None:
            return Response(
                {"detail": f"Already entered as {row.tiger_fiche_no}."},
                status=status.HTTP_409_CONFLICT,
            )
        row.tiger_entered_at = timezone.now()
        row.tiger_entered_by = request.user
        row.tiger_fiche_no = data.validated_data["fiche_no"]
        row.save(update_fields=["tiger_entered_at", "tiger_entered_by", "tiger_fiche_no"])
        return Response(type(self).payload(row))


class TigerMovementQueueView(QueueView):
    """Goods the warehouse noted."""

    model, payload = StockMovement, movement_payload


class TigerMovementEnteredView(EnteredView):
    model, payload = StockMovement, movement_payload


class TigerFinanceQueueView(QueueView):
    """Income, expenses, transfers and advances the accountant noted."""

    model, payload = FinanceEntry, finance_payload


class TigerFinanceEnteredView(EnteredView):
    model, payload = FinanceEntry, finance_payload
