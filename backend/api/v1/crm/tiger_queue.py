"""Sales made in the app that somebody still has to type into Logo Tiger."""

from decimal import Decimal

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import permissions, serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from api.v1.app.notifications import bosses, notify, people_with
from api.v1.common.permissions import has_access
from chat.models import Notification
from crm.enums import DecisionStatus, OrderStatus
from crm.models import Contract, Customer, FinanceEntry, Order, PriceChange, StockMovement
from tiger.client import TigerConnectionError
from tiger.services import get_product
from users.enums import AccessKey, Panel


class IsTigerOperator(permissions.BasePermission):
    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated) and (
            Panel.TIGER_OPERATOR in user.get_panels() or has_access(user, AccessKey.LOGO_TIGER_ERP)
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
        "discount_percent": order.discount.percent if hasattr(order, "discount") else 0,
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
            .select_related("seller", "cashier", "discount")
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

    def rows(self):
        return self.model.objects.all()

    @extend_schema(tags=["CRM Tiger queue"], responses={200: OpenApiTypes.OBJECT})
    def get(self, request):
        entered = request.query_params.get("entered") in ("true", "1")
        rows = (
            self.rows().filter(tiger_entered_at__isnull=not entered)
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

    def rows(self):
        return self.model.objects.all()

    @extend_schema(
        tags=["CRM Tiger queue"], request=EnteredInput, responses={200: OpenApiTypes.OBJECT}
    )
    @transaction.atomic
    def post(self, request, pk: int):
        data = EnteredInput(data=request.data)
        data.is_valid(raise_exception=True)
        row = get_object_or_404(self.rows().select_for_update(), pk=pk)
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


def entry_facts(row) -> dict:
    return {
        "id": row.pk,
        "code": row.code,
        "created_by": str(row.created_by),
        "created_at": row.created_at,
        "tiger_fiche_no": row.tiger_fiche_no,
        "tiger_entered_at": row.tiger_entered_at,
    }


def price_payload(change: PriceChange) -> dict:
    return {
        **entry_facts(change),
        "item_code": change.item_code,
        "item_name": change.item_name,
        "old_price": change.old_price,
        "new_price": change.new_price,
        "note": change.note,
        "status": change.status,
    }


def customer_payload(customer: Customer) -> dict:
    return {
        **entry_facts(customer),
        "name": customer.name,
        "phone": customer.phone,
        "kind": customer.kind,
        "company_name": customer.company_name,
        "city": customer.city,
    }


def contract_payload(contract: Contract) -> dict:
    return {
        **entry_facts(contract),
        "customer_name": contract.customer_name,
        "contract_type": contract.contract_type,
        "planned_amount": contract.planned_amount,
        "discount_percent": contract.discount_percent,
    }


class PriceProposalInput(serializers.Serializer):
    item_code = serializers.CharField(max_length=64)
    new_price = serializers.DecimalField(max_digits=14, decimal_places=2, min_value=Decimal("0.01"))
    note = serializers.CharField(max_length=2000, required=False, allow_blank=True)


class ApprovedPrices:
    model, payload = PriceChange, price_payload

    def rows(self):
        return PriceChange.objects.filter(status=DecisionStatus.APPROVED)


class TigerPriceQueueView(ApprovedPrices, QueueView):
    """Approved new prices. POST proposes one; the commercial director decides."""

    @extend_schema(
        tags=["CRM Tiger queue"], request=PriceProposalInput, responses={201: OpenApiTypes.OBJECT}
    )
    def post(self, request):
        data = PriceProposalInput(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            product = get_product(data.validated_data["item_code"])
        except TigerConnectionError:
            return Response(
                {"detail": "Logo Tiger is not answering.", "code": "tiger_unavailable"},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        if product is None:
            raise serializers.ValidationError({"item_code": "Not found in Logo Tiger."})
        change = PriceChange.objects.create(
            item_code=product["code"],
            item_name=product["name"],
            old_price=product["price"] or 0,
            new_price=data.validated_data["new_price"],
            note=data.validated_data.get("note", ""),
            created_by=request.user,
        )
        notify(
            people_with(Panel.KOMMERSIYA_DIR, request.user) or bosses(request.user),
            Notification.Kind.APPROVAL,
            f"Täze baha teklibi {change.code}",
            f"{change.item_name}: {change.new_price} TMT",
            f"p{change.pk}",
        )
        return Response(price_payload(change), status=status.HTTP_201_CREATED)


class TigerPriceEnteredView(ApprovedPrices, EnteredView):
    pass


class TigerCustomerQueueView(QueueView):
    """New customers. The `fiche_no` is the account code they received in Tiger."""

    model, payload = Customer, customer_payload


class TigerCustomerEnteredView(EnteredView):
    model, payload = Customer, customer_payload


class TigerContractQueueView(QueueView):
    model, payload = Contract, contract_payload


class TigerContractEnteredView(EnteredView):
    model, payload = Contract, contract_payload
