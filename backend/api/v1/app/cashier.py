"""Cashier panel: confirm payments, X and Z reports. Each cashier has their own shift."""

from decimal import Decimal

from django.db import transaction
from django.db.models import Count, Q, Sum
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.response import Response

from crm.enums import OrderSource, OrderStatus, PaymentMethod
from crm.models import Order, ZReport
from users.enums import AccessKey, Panel

from .auth import display_name
from .common import AppView, PanelAccess, money, short_time
from .checks import tiger_latency_ms
from .notifications import Kind, bosses, bosses_who_want, notify, people_with
from .orders import PAID_STATUSES, PEOPLE, SALE_METHODS, get_order, product_label, sale_payload
from .seller import start_of_day

ONLINE = (PaymentMethod.CARD_ONLINE, PaymentMethod.BANK_TRANSFER)
CONFIRM_METHODS = {
    "Nagt": PaymentMethod.CASH,
    "Karta terminal": PaymentMethod.CARD_TERMINAL,
    "Bank geçirim": PaymentMethod.BANK_TRANSFER,
}


class ConfirmInput(serializers.Serializer):
    payment_method = serializers.ChoiceField(choices=tuple(CONFIRM_METHODS))
    # Accepted because the app sends it; the Tiger operator enters every sale by hand
    sync_logo_tiger = serializers.BooleanField(default=False)


class RejectInput(serializers.Serializer):
    reason = serializers.CharField(max_length=1000, required=False, allow_blank=True)


class ManualInput(serializers.Serializer):
    productName = serializers.CharField(max_length=255)
    amountTmt = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0.01"))
    paymentMethod = serializers.ChoiceField(choices=("Nagt", "Karta terminal"))
    customerName = serializers.CharField(max_length=255, required=False, allow_blank=True)


def paid_orders(user):
    """Payments this person took; Baslyk sees every cashier's."""
    orders = Order.objects.filter(status__in=PAID_STATUSES).select_related(*PEOPLE)
    return (orders if user.is_baslyk else orders.filter(cashier=user)).order_by("-paid_at")


def open_shift(user):
    return paid_orders(user).filter(z_report=None)


def shift_totals(orders) -> dict:
    """Money really received. Instalment sales count as receipts but not as money."""
    cash = Q(payment_method=PaymentMethod.CASH)
    terminal = Q(payment_method=PaymentMethod.CARD_TERMINAL)
    online = Q(payment_method__in=ONLINE)
    totals = orders.order_by().aggregate(
        cash=Sum("amount", filter=cash),
        cash_count=Count("id", filter=cash),
        terminal=Sum("amount", filter=terminal),
        terminal_count=Count("id", filter=terminal),
        online=Sum("amount", filter=online),
        online_count=Count("id", filter=online),
        count=Count("id"),
        entered=Count("id", filter=Q(tiger_entered_at__isnull=False)),
    )
    for key in ("cash", "terminal", "online"):
        totals[key] = totals[key] or Decimal(0)
    totals["card"] = totals["terminal"] + totals["online"]
    totals["total"] = totals["cash"] + totals["card"]
    return totals


def pending_orders():
    return Order.objects.filter(status=OrderStatus.PENDING_PAYMENT).select_related(*PEOPLE)


def day_label(value) -> str:
    return timezone.localtime(value).strftime("%d.%m.%Y")


def tell_warehouse(order: Order) -> None:
    notify(
        people_with(Panel.SKLADCY, order.cashier),
        Kind.ORDER,
        f"Tölenen sargyt {order.code}",
        f"Taýýarlamaly: {product_label(order)}",
        order.pk,
    )


class CashierView(AppView):
    permission_classes = (PanelAccess,)
    panel = Panel.KASSIR
    read_access = (AccessKey.CASH_REGISTER,)

    @staticmethod
    def receipt(order: Order) -> Response:
        return Response(
            {"success": True, "receipt": sale_payload(order), "tiger_synced": False},
            status=status.HTTP_201_CREATED,
        )


@extend_schema(tags=["App: Cashier"], responses={200: OpenApiTypes.OBJECT})
class DashboardView(CashierView):
    def get(self, request):
        shift = open_shift(request.user)
        totals, pending = shift_totals(shift), list(pending_orders().order_by("created_at"))
        waiting = totals["count"] - totals["entered"]
        percent = round(100 * totals["entered"] / totals["count"]) if totals["count"] else 100
        last = shift.filter(tiger_entered_at__isnull=False).order_by("-tiger_entered_at").first()
        return Response(
            {
                "kpi": {
                    "total_register_tmt": money(totals["total"]),
                    "cash_tmt": money(totals["cash"]),
                    "card_tmt": money(totals["card"]),
                    "pending_count": len(pending),
                    "pending_total_tmt": money(sum(o.amount for o in pending)),
                    "confirmed_receipts_count": totals["count"],
                    "tiger_sync_percent": percent,
                    "reconciled_status": "Garaşylýar" if waiting else "Gabat gelýär",
                    "reconciled_subtitle": f"{waiting} çek Logo Tiger-a girizilmeli"
                    if waiting
                    else "Ähli çekler Logo Tiger-a girizildi",
                },
                "tiger_sync": {
                    "synced": waiting == 0,
                    "status_title": "Logo Tiger-a operator tarapyndan girizilýär",
                    "last_sync_time": short_time(last.tiger_entered_at) if last else "",
                },
                "pending_payments": [sale_payload(o) for o in pending],
                "recent_transactions": [sale_payload(o) for o in shift[:20]],
            }
        )


@extend_schema(tags=["App: Cashier"], responses={200: OpenApiTypes.OBJECT})
class PendingPaymentsView(CashierView):
    def get(self, request):
        orders = list(pending_orders().order_by("created_at"))
        total = money(sum(o.amount for o in orders))
        now = timezone.now()
        waited = [(now - o.created_at).total_seconds() / 60 for o in orders]
        names = dict.fromkeys(o.seller.first_name or o.seller.username for o in orders)
        return Response(
            {
                "summary": {
                    "pending_count": len(orders),
                    "pending_total_tmt": total,
                    "seller_count": len(orders),
                    "seller_total_tmt": total,
                    "seller_names_label": ", ".join(names),
                    "web_count": 0,
                    "web_total_tmt": 0,
                    "avg_wait_minutes": round(sum(waited) / len(waited)) if waited else 0,
                },
                "items": [
                    {
                        **sale_payload(order),
                        "productDetail": product_label(order),
                        "stockStatus": "Rezerw edildi (Bron)",
                        "deliveryFeeLabel": "",
                        "sourceLabel": f"Satyjy: {display_name(order.seller)}",
                        "isCurrent": index == 0,
                    }
                    for index, order in enumerate(orders)
                ],
            }
        )


@extend_schema(tags=["App: Cashier"], responses={201: OpenApiTypes.OBJECT})
class AcceptView(CashierView):
    """One tap: the payment method the seller chose."""

    @extend_schema(request=None)
    @transaction.atomic
    def post(self, request, pk: int):
        order = get_order(pk)
        order.pay(request.user)
        tell_warehouse(order)
        return self.receipt(order)


@extend_schema(tags=["App: Cashier"], responses={201: OpenApiTypes.OBJECT})
class ConfirmView(CashierView):
    @extend_schema(request=ConfirmInput)
    @transaction.atomic
    def post(self, request, pk: int):
        method = CONFIRM_METHODS[self.read(ConfirmInput)["payment_method"]]
        order = get_order(pk)
        order.pay(request.user, method)
        tell_warehouse(order)
        return self.receipt(order)


@extend_schema(tags=["App: Cashier"], responses={200: OpenApiTypes.OBJECT})
class RejectView(CashierView):
    @extend_schema(request=RejectInput)
    @transaction.atomic
    def post(self, request, pk: int):
        order = get_order(pk)
        order.reject(request.user, self.read(RejectInput).get("reason", ""))
        return Response({"success": True, "order_id": str(order.pk)})


@extend_schema(tags=["App: Cashier"], responses={201: OpenApiTypes.OBJECT})
class ManualPaymentView(CashierView):
    """A payment without a seller's order. Nothing to load, so it is finished at once."""

    @extend_schema(request=ManualInput)
    def post(self, request):
        data = self.read(ManualInput)
        now = timezone.now()
        order = Order.objects.create(
            source=OrderSource.CASHIER,
            status=OrderStatus.COMPLETED,
            seller=request.user,
            cashier=request.user,
            created_by=request.user,
            updated_by=request.user,
            customer_name=data.get("customerName") or "Dükandaky müşderi",
            item_name=data["productName"],
            unit_price=data["amountTmt"],
            amount=data["amountTmt"],
            payment_method=CONFIRM_METHODS[data["paymentMethod"]],
            paid_at=now,
            completed_at=now,
        )
        return self.receipt(order)


@extend_schema(tags=["App: Cashier"], responses={200: OpenApiTypes.OBJECT})
class TransactionsView(CashierView):
    def get(self, request):
        return Response([sale_payload(order) for order in paid_orders(request.user)[:200]])


@extend_schema(tags=["App: Cashier"], responses={200: OpenApiTypes.OBJECT})
class XReportView(CashierView):
    def get(self, request):
        totals, now = shift_totals(open_shift(request.user)), timezone.localtime()
        return Response(
            {
                "report_id": f"X-{now:%Y%m%d-%H%M}",
                "generated_at": f"{now:%d.%m.%Y • %H:%M}",
                "opening_balance_tmt": 0,
                "cash_sales_tmt": money(totals["cash"]),
                "card_sales_tmt": money(totals["card"]),
                "total_sales_tmt": money(totals["total"]),
                "receipts_count": totals["count"],
                "expected_drawer_tmt": money(totals["cash"]),
            }
        )


@extend_schema(tags=["App: Cashier"], responses={200: OpenApiTypes.OBJECT})
class ZReportView(CashierView):
    """The open shift, or today's closed one when nothing was sold after closing."""

    def get(self, request):
        reports = ZReport.objects.select_related("cashier")
        if not request.user.is_baslyk:
            reports = reports.filter(cashier=request.user)
        orders = open_shift(request.user)
        closed = None
        if not orders.exists():
            closed = reports.filter(closed_at__gte=start_of_day()).first()
            if closed:
                orders = paid_orders(request.user).filter(z_report=closed)
        totals = shift_totals(orders)
        first = orders.order_by("paid_at").first()
        waiting, pending = totals["count"] - totals["entered"], pending_orders().count()
        return Response(
            {
                "kpi": {
                    "total_today_tmt": money(totals["total"]),
                    "cash_tmt": money(totals["cash"]),
                    "card_tmt": money(totals["card"]),
                    "receipts_count": totals["count"],
                    "register_status": "Ýapyk (Arhiw)" if closed else "Açyk",
                    "register_subtitle": "Z-Atçot ýapyldy" if closed else "Amallar dowam edýär",
                    "z_report_status": "Ýapyldy" if closed else "Garaşylýar",
                    "z_report_subtitle": short_time(closed.closed_at)
                    if closed
                    else "Gün ahyrynda ýapylmaly",
                    "is_closed": closed is not None,
                },
                "breakdown": {
                    "opening_balance_tmt": 0,
                    "opening_time_label": short_time(first.paid_at) if first else "",
                    "cash_sales_tmt": money(totals["cash"]),
                    "cash_orders_count": totals["cash_count"],
                    "pos_sales_tmt": money(totals["terminal"]),
                    "pos_orders_count": totals["terminal_count"],
                    "online_sales_tmt": money(totals["online"]),
                    "online_orders_count": totals["online_count"],
                    "total_sales_tmt": money(totals["total"]),
                    "total_orders_count": totals["count"],
                    "expected_cash_drawer_tmt": money(totals["cash"]),
                },
                "recent_operations": [
                    {
                        "id": str(order.pk),
                        "orderCode": order.code,
                        "productName": product_label(order),
                        "paymentMethod": SALE_METHODS[order.payment_method],
                        "amountTmt": money(order.amount),
                        "timeLabel": short_time(order.paid_at),
                    }
                    for order in orders[:50]
                ],
                "pre_close_checks": [
                    {
                        "id": "pending",
                        "label": f"Garaşylýan töleg ýok ({pending} galdy)"
                        if pending
                        else "Ähli garaşylýan tölegler tassyklanyldy",
                        "done": pending == 0,
                    },
                    {
                        "id": "tiger",
                        "label": f"Logo Tiger-a girizilmeli çek: {waiting}"
                        if waiting
                        else "Ähli çekler Logo Tiger-a girizildi",
                        "done": waiting == 0,
                    },
                ],
                "archive": [
                    {
                        "id": str(report.pk),
                        "dateLabel": day_label(report.closed_at),
                        "closedAt": timezone.localtime(report.closed_at).strftime("%H:%M"),
                        "cashierName": display_name(report.cashier),
                        "receiptsCount": report.receipts_count,
                        "totalTmt": money(report.total),
                        "cashTmt": money(report.cash),
                        "cardTmt": money(report.terminal + report.online),
                        "status": "Ýapyldy",
                        "countedCashTmt": None
                        if report.counted_cash is None
                        else money(report.counted_cash),
                        "differenceTmt": money(report.difference),
                        "differenceReason": report.difference_reason,
                    }
                    for report in reports[:60]
                ],
            }
        )


class CloseInput(serializers.Serializer):
    """The app also sends `difference_tmt`; the server counts it itself."""

    actual_cash_tmt = serializers.DecimalField(
        max_digits=14, decimal_places=2, min_value=0, required=False, allow_null=True
    )
    difference_reason = serializers.CharField(max_length=1000, required=False, allow_blank=True)


@extend_schema(tags=["App: Cashier"], responses={201: OpenApiTypes.OBJECT})
class CloseZReportView(CashierView):
    """Closes the cashier's own shift. Waiting payments stay for the next one."""

    @extend_schema(request=CloseInput)
    @transaction.atomic
    def post(self, request):
        data = self.read(CloseInput)
        mine = Order.objects.filter(
            cashier=request.user, z_report=None, status__in=PAID_STATUSES
        ).order_by()
        ids = list(mine.select_for_update().values_list("pk", flat=True))
        if not ids:
            raise serializers.ValidationError({"detail": "Ýapmak üçin açyk amal ýok."})
        orders = Order.objects.filter(pk__in=ids)
        totals = shift_totals(orders)
        counted, reason = data.get("actual_cash_tmt"), data.get("difference_reason", "").strip()
        # The opening balance is always 0, so the drawer should hold the cash payments
        difference = 0 if counted is None else counted - (totals["cash"] or 0)
        if difference and not reason:
            raise serializers.ValidationError(
                {"difference_reason": f"Tapawut {money(difference)} TMT: sebäbini ýazyň."}
            )
        report = ZReport.objects.create(
            counted_cash=counted,
            difference_reason=reason if difference else "",
            cashier=request.user,
            cash=totals["cash"],
            terminal=totals["terminal"],
            online=totals["online"],
            receipts_count=totals["count"],
        )
        orders.update(z_report=report)
        if difference:
            notify(
                bosses(request.user),
                Kind.APPROVAL,
                f"Kassada tapawut: {money(difference)} TMT",
                f"{display_name(request.user)}, Z-{report.pk}. Sebäbi: {reason}",
                f"Z-{report.pk}",
            )
        else:
            notify(
                bosses_who_want("notifCashier", request.user),
                Kind.ORDER,
                f"Kassa ýapyldy: {money(report.total)} TMT",
                f"{display_name(request.user)}, Z-{report.pk}, {report.receipts_count} çek",
                f"Z-{report.pk}",
            )
        return Response(
            {
                "success": True,
                "report_id": f"Z-{report.pk}",
                "total_tmt": money(report.total),
                "receipts_count": report.receipts_count,
                "archived_at": report.closed_at.isoformat(),
                "actual_cash_tmt": None if counted is None else money(counted),
                "difference_tmt": money(difference),
            },
            status=status.HTTP_201_CREATED,
        )


@extend_schema(tags=["App: Cashier"], responses={200: OpenApiTypes.OBJECT})
class TigerSyncView(CashierView):
    """Which receipts of the open shift the Tiger operator has already entered."""

    write_access = ()

    def get(self, request):
        shift = open_shift(request.user)
        totals, orders = shift_totals(shift), list(shift[:300])
        waiting = totals["count"] - totals["entered"]
        entered_at = max((o.tiger_entered_at for o in orders if o.tiger_entered_at), default=None)
        return Response(
            {
                "summary": {
                    "status_label": "Garaşylýar" if waiting else "Gabat gelýär",
                    "status_subtitle": f"{waiting} çek girizilmeli" if waiting else "Hemmesi girizildi",
                    "crm_receipts_count": totals["count"],
                    "crm_total_tmt": money(totals["total"]),
                    "tiger_synced_count": totals["entered"],
                    "tiger_synced_pct": self.percent(totals),
                    "last_sync_label": short_time(entered_at),
                    "next_sync_label": "Operator el bilen girizýär",
                    "counts": {
                        "all": totals["count"],
                        "matched": totals["entered"],
                        "mismatch": 0,
                        "pending": waiting,
                    },
                },
                "integration": {
                    "erp_status": "Logo Tiger: diňe okamak",
                    "api_status": "",
                    "last_sync_full": short_time(entered_at),
                    "online": True,
                },
                "records": [
                    {
                        "id": str(o.pk),
                        "receiptCode": o.code,
                        "timeLabel": short_time(o.paid_at),
                        "productName": product_label(o),
                        "customerName": o.customer_name,
                        "sellerName": display_name(o.seller),
                        "amountTmt": money(o.amount),
                        "tigerRef": o.tiger_fiche_no,
                        "status": "matched" if o.tiger_entered_at else "pending",
                    }
                    for o in orders
                ],
                "stock_comparison": [],
            }
        )

    @staticmethod
    def percent(totals: dict) -> int:
        return round(100 * totals["entered"] / totals["count"]) if totals["count"] else 100

    @extend_schema(request=None)
    def post(self, request):
        """Nothing is pushed to Tiger: this checks the connection and reports progress."""
        latency = tiger_latency_ms()
        totals = shift_totals(open_shift(request.user))
        waiting = totals["count"] - totals["entered"]
        return Response(
            {
                "success": True,
                "last_sync_time": short_time(timezone.now()),
                "synced_percent": self.percent(totals),
                "message": f"Logo Tiger jogap berýär ({latency} ms). "
                + (f"Operator ýene {waiting} çek girizmeli." if waiting else "Ähli çekler girizildi."),
            }
        )


class TigerSyncRunView(TigerSyncView):
    http_method_names = ["post", "options"]
