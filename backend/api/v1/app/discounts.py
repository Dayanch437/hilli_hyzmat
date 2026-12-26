"""Discounts and price changes: who may ask, who may decide, and what a sale then costs."""

from decimal import Decimal

from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from crm.enums import DecisionStatus
from crm.models import DiscountRequest, ItemPolicy, PriceChange
from users.enums import Panel
from users.models import Staff

from .auth import display_name
from .common import AlreadyDecided, money, short_time
from .notifications import Kind, bosses, notify, people_with
from .orders import discounted
from .seller import SellerView, sellable_product

# Agreed with Dayanch on 25.12.2026: anything above this is for Baslyk
DIRECTOR_LIMIT = Decimal(10)
STATUS_LABELS = {
    DecisionStatus.PENDING: "Garaşylýar",
    DecisionStatus.APPROVED: "Tassyklandy",
    DecisionStatus.REJECTED: "Ret edildi",
}


def item_limits() -> dict[str, Decimal]:
    return dict(ItemPolicy.objects.values_list("item_code", "max_discount"))


def director_limit(item_code: str, limits: dict | None = None) -> Decimal:
    """What the director may approve on this product without Baslyk."""
    limits = item_limits() if limits is None else limits
    return min(DIRECTOR_LIMIT, limits.get(item_code, DIRECTOR_LIMIT))


def decide_discount(pk: int, staff: Staff, approve: bool, note: str = "") -> DiscountRequest:
    """Call inside a transaction."""
    request = get_object_or_404(DiscountRequest.objects.select_for_update(), pk=pk)
    if request.status != DecisionStatus.PENDING:
        raise AlreadyDecided()
    if approve and not staff.is_baslyk:
        if request.seller_id == staff.pk:
            raise PermissionDenied("Öz soragyňyzy özüňiz tassyklap bilmeýärsiňiz.")
        limit = director_limit(request.item_code)
        if request.percent > limit:
            raise PermissionDenied(
                f"{money(limit)}%-den ýokary arzanladyşy diňe Başlyk tassyklap biler."
            )
    request.decide(staff, approve, note)
    return request


def decide_price(pk: int, staff: Staff, approve: bool, note: str = "") -> PriceChange:
    """Call inside a transaction."""
    change = get_object_or_404(PriceChange.objects.select_for_update(), pk=pk)
    if change.status != DecisionStatus.PENDING:
        raise AlreadyDecided()
    if approve:
        replace_waiting_price(change.item_code, staff)
    change.decide(staff, approve, note)
    return change


def replace_waiting_price(item_code: str, staff: Staff) -> None:
    """Tiger must never receive two prices for one product: the newer one wins."""
    PriceChange.objects.filter(
        item_code=item_code, status=DecisionStatus.APPROVED, tiger_entered_at=None
    ).update(
        status=DecisionStatus.REJECTED,
        decided_by=staff,
        decided_at=timezone.now(),
        decision_note="Täze baha bilen çalşyldy",
    )


class DiscountInput(serializers.Serializer):
    item_id = serializers.CharField(max_length=64)
    quantity = serializers.IntegerField(min_value=1, max_value=1000, default=1)
    percent = serializers.DecimalField(
        max_digits=5, decimal_places=2, min_value=Decimal("0.01"), max_value=Decimal(99)
    )
    customer_name = serializers.CharField(max_length=255, required=False, allow_blank=True)
    reason = serializers.CharField(max_length=2000, required=False, allow_blank=True)


def seller_payload(request: DiscountRequest) -> dict:
    return {
        "id": str(request.pk),
        "code": request.code,
        "item_id": request.item_code,
        "item_name": request.item_name,
        "quantity": request.quantity,
        "percent": money(request.percent),
        "base_price_tmt": money(request.base_price),
        "final_price_tmt": money(discounted(request.base_price, request.percent)),
        "customer_name": request.customer_name,
        "reason": request.reason,
        "status": request.status,
        "status_label": STATUS_LABELS[request.status],
        "decision_note": request.decision_note,
        "is_used": request.is_used,
        "created_at": short_time(request.created_at),
    }


@extend_schema(tags=["App: Seller"], responses={200: OpenApiTypes.OBJECT})
class DiscountRequestsView(SellerView):
    """
    The seller's own requests. Pass an approved one as `discount_request_id` to
    POST /seller/sales and the sale gets the lower price.
    """

    def get(self, request):
        mine = DiscountRequest.objects.filter(seller=request.user).select_related("order")[:100]
        return Response([seller_payload(row) for row in mine])

    @extend_schema(request=DiscountInput, responses={201: OpenApiTypes.OBJECT})
    def post(self, request):
        data = self.read(DiscountInput)
        product = sellable_product(data["item_id"])
        row = DiscountRequest.objects.create(
            seller=request.user,
            item_code=product["code"],
            item_name=product["name"],
            quantity=data["quantity"],
            base_price=product["price"],
            percent=data["percent"],
            customer_name=data.get("customer_name", ""),
            reason=data.get("reason", ""),
        )
        # Above the director's limit only Baslyk can decide
        within = row.percent <= director_limit(row.item_code)
        directors = people_with(Panel.KOMMERSIYA_DIR, request.user) if within else []
        notify(
            directors or bosses(request.user),
            Kind.APPROVAL,
            f"Arzanladyş soragy {row.code}: {money(row.percent)}%",
            f"{row.item_name}. Satyjy: {display_name(request.user)}",
            f"d{row.pk}",
        )
        return Response(
            {
                "success": True,
                "request": seller_payload(row),
                "message": "Arzanladyş soragy kommersiýa direktoryna iberildi",
            },
            status=status.HTTP_201_CREATED,
        )


def set_price(product: dict, new_price, staff: Staff) -> PriceChange:
    """The director's own price needs no approval. Call inside a transaction."""
    replace_waiting_price(product["code"], staff)
    change = PriceChange.objects.create(
        item_code=product["code"],
        item_name=product["name"],
        old_price=product["price"] or 0,
        new_price=new_price,
        created_by=staff,
    )
    change.decide(staff, True)
    return change
