"""What the four order panels share: loading an order, stock left, common fields."""

from decimal import ROUND_HALF_UP, Decimal

from django.db.models import Sum
from django.shortcuts import get_object_or_404

from crm.enums import OrderStatus, PaymentMethod
from crm.models import Order
from users.phones import format_phone

from .auth import display_name
from .common import money, short_time

PEOPLE = ("seller", "cashier", "driver")
PAID_STATUSES = (
    OrderStatus.PAID,
    OrderStatus.PREPARED,
    OrderStatus.LOADED,
    OrderStatus.ON_WAY,
    OrderStatus.INSTALLED,
    OrderStatus.COMPLETED,
)
# The app's SaleOrder type knows only these names
SALE_METHODS = {
    PaymentMethod.CASH: "Nagt",
    PaymentMethod.CARD_TERMINAL: "Karta terminal",
    PaymentMethod.CARD_ONLINE: "Karta (Onlaýn)",
    PaymentMethod.BANK_TRANSFER: "Karta (Onlaýn)",
    PaymentMethod.INSTALLMENT: "Garaşaryna",
}


def get_order(pk: int, queryset=None) -> Order:
    """Load an order for changing it. The row stays locked until the request ends."""
    base = Order.objects.all() if queryset is None else queryset
    return get_object_or_404(base.select_for_update(of=("self",)), pk=pk)


def reserved_stock() -> dict[str, int]:
    """Pieces sold in the app that Logo Tiger still counts as in stock."""
    rows = (
        Order.objects.filter(tiger_entered_at=None)
        .exclude(status=OrderStatus.REJECTED)
        .exclude(item_code="")
        .values_list("item_code")
        .annotate(total=Sum("quantity"))
        .order_by()
    )
    return dict(rows)


def discounted(price, percent) -> Decimal:
    exact = Decimal(str(price)) * (100 - Decimal(str(percent))) / 100
    return exact.quantize(Decimal("0.01"), ROUND_HALF_UP)


def product_label(order: Order) -> str:
    return f"{order.item_name} ({order.quantity} sany)" if order.quantity > 1 else order.item_name


def sale_status(order: Order) -> str:
    if order.status == OrderStatus.PENDING_PAYMENT:
        return "Garaşylýar"
    if order.status == OrderStatus.ON_WAY:
        return "Ýolda"
    if order.status in (OrderStatus.INSTALLED, OrderStatus.COMPLETED):
        return "Gurnaldy"
    return "Tassyklandy"


def sale_payload(order: Order) -> dict:
    """The app's `SaleOrder`."""
    return {
        "id": str(order.pk),
        "code": order.code,
        "productName": product_label(order),
        "customerName": order.customer_name,
        "customerPhone": format_phone(order.customer_phone),
        "sellerName": display_name(order.seller),
        "source": "Satyjydan",
        "amountTmt": money(order.amount),
        "paymentMethod": SALE_METHODS[order.payment_method],
        "status": sale_status(order),
        "createdAt": short_time(order.paid_at or order.created_at),
        "logoTigerSynced": order.tiger_entered_at is not None,
    }
