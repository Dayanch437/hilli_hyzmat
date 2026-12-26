"""Seller panel: live stock, sales sent to the cashier, walk-in customers."""

from decimal import Decimal

from django.db import transaction
from django.db.models import Count, Q, Sum
from django.http import Http404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers, status
from rest_framework.response import Response

from crm.enums import (
    DecisionStatus,
    LeadSource,
    LeadStage,
    OrderStatus,
    PaymentMethod,
    VisitKind,
)
from crm.models import DiscountRequest, Lead, Order
from hr.enums import Status
from hr.models import TaskProgress
from tiger.services import get_product, get_products
from users.enums import AccessKey, Panel
from users.phones import format_phone, normalize_phone

from .auth import display_name
from .bonuses import own_bonus_or_none
from .common import AppView, PanelAccess, money, short_time
from .notifications import Kind, bosses_who_want, notify, people_with
from .orders import PAID_STATUSES, discounted, product_label, reserved_stock
from .sellers import daily_plan

LOW_STOCK = 1
INVENTORY_LIMIT = 2000
SELLER_METHODS = {
    PaymentMethod.CASH: "Nagt",
    PaymentMethod.CARD_TERMINAL: "Karta",
    PaymentMethod.CARD_ONLINE: "Karta",
    PaymentMethod.BANK_TRANSFER: "Karta",
    PaymentMethod.INSTALLMENT: "Garaşaryna",
}
STAGE_LABELS = {
    OrderStatus.PENDING_PAYMENT: "Kassire iberildi",
    OrderStatus.PAID: "Kassirde (Tölenildi)",
    OrderStatus.PREPARED: "Skladda taýýarlanýar",
    OrderStatus.LOADED: "Ulaga ýüklendi",
    OrderStatus.ON_WAY: "Eltilýär (Ýolda)",
    OrderStatus.INSTALLED: "Gurnaldy",
    OrderStatus.COMPLETED: "Gurnaldy / Tamam",
    OrderStatus.REJECTED: "Kassir ret etdi",
}
FINISHED = (OrderStatus.INSTALLED, OrderStatus.COMPLETED)


def product_payload(product: dict, reserved: dict[str, int]) -> dict:
    """The app's `InventoryItem`. Stock is Tiger's minus what the app has already sold."""
    held = reserved.get(product["code"], 0)
    stock = money(product["stock"] - held)
    shop = money(product["shop_stock"])
    return {
        "id": product["code"],
        "sku": product["code"],
        "code": product["code"],
        "name": product["name"],
        "category": product["category"] or "Beýlekiler",
        "color": "",
        "stock": stock,
        "showroomStock": shop,
        "warehouseStock": money(product["stock"] - product["shop_stock"]),
        "priceTmt": money(product["price"]),
        "unit": product["unit"] or "",
        "lowStock": stock <= LOW_STOCK,
        "onSale": False,
    }


@extend_schema(tags=["App: Seller"], responses={200: OpenApiTypes.OBJECT})
class InventoryView(AppView):
    """Products in stock; with `search`, all matching products."""

    permission_classes = (PanelAccess,)
    read_access = (AccessKey.WAREHOUSE_STOCK,)

    @property
    def panel(self):
        # Sellers, warehouse and the commercial director share this list
        mine = self.request.user.get_panels() if self.request.user.is_authenticated else []
        shared = (Panel.SATYJY, Panel.SKLADCY, Panel.KOMMERSIYA_DIR)
        return next((p for p in shared if p in mine), Panel.SATYJY)

    @extend_schema(
        parameters=[OpenApiParameter(n, OpenApiTypes.STR) for n in ("search", "category", "status")]
    )
    def get(self, request):
        query = request.query_params
        search = (query.get("search") or "").strip() or None
        reserved = reserved_stock()
        items = [
            product_payload(p, reserved) for p in get_products(search=search, limit=INVENTORY_LIMIT)
        ]
        category = query.get("category")
        if category and category != "all":
            items = [i for i in items if i["category"] == category]
        wanted = query.get("status")
        if wanted == "in_stock":
            items = [i for i in items if i["stock"] > LOW_STOCK]
        elif wanted == "low_stock":
            items = [i for i in items if i["lowStock"]]
        elif wanted == "on_sale":
            items = [i for i in items if i["onSale"]]
        return Response(items)


class InventoryItemView(InventoryView):
    @extend_schema(operation_id="app_inventory_item", parameters=[])
    def get(self, request, code: str):
        product = get_product(code)
        if product is None:
            raise Http404
        return Response(product_payload(product, reserved_stock()))


class SaleInput(serializers.Serializer):
    customer_name = serializers.CharField(max_length=255)
    phone = serializers.CharField(max_length=50)
    item_id = serializers.CharField(max_length=64)
    quantity = serializers.IntegerField(min_value=1, max_value=1000, default=1)
    payment_method = serializers.ChoiceField(
        choices=("cash", "card_terminal", "card_online", "installment")
    )
    address = serializers.CharField(max_length=500, required=False, allow_blank=True)
    note = serializers.CharField(max_length=2000, required=False, allow_blank=True)
    discount_request_id = serializers.IntegerField(required=False, allow_null=True)

    def validate(self, data):
        # The app also puts the address in front of the note: "address • note"
        address, note = data.get("address", "").strip(), data.get("note", "").strip()
        if address and (note == address or note.startswith(f"{address} •")):
            note = note[len(address):].lstrip(" •")
        return {**data, "address": address, "note": note}


class QuickLeadInput(serializers.Serializer):
    mode = serializers.ChoiceField(choices=("visit", "sale", "inquiry"))
    status_label = serializers.CharField(max_length=255, required=False, allow_blank=True)
    item_id = serializers.CharField(max_length=64, required=False, allow_blank=True)
    phone = serializers.CharField(max_length=50, allow_blank=True, default="")
    customer_name = serializers.CharField(max_length=255, required=False, allow_blank=True)


class VisitInput(serializers.Serializer):
    type = serializers.ChoiceField(choices=("visit", "inquiry"))
    phone = serializers.CharField(max_length=50, allow_blank=True, default="")
    item_id = serializers.CharField(max_length=64, required=False, allow_blank=True)


def sellable_product(item_code: str) -> dict:
    product = get_product(item_code)
    if product is None:
        raise serializers.ValidationError({"item_id": "Bu haryt Logo Tiger-da tapylmady."})
    if not product["price"] or product["price"] <= 0:
        raise serializers.ValidationError({"item_id": "Bu harydyň Logo Tiger-da bahasy ýok."})
    return product


def approved_discount(seller, pk: int, item_code: str, quantity: int) -> DiscountRequest:
    """Locks the request, so one approval cannot serve two sales."""
    discount = (
        # No select_related: a joined order would be the one from before the lock
        DiscountRequest.objects.select_for_update()
        .filter(pk=pk, seller=seller, status=DecisionStatus.APPROVED)
        .first()
    )
    problem = None
    if discount is None:
        problem = "Tassyklanan arzanladyş tapylmady."
    elif discount.is_used:
        problem = "Bu arzanladyş eýýäm ulanyldy."
    elif discount.item_code != item_code or quantity > discount.quantity:
        problem = "Arzanladyş başga haryt ýa-da az mukdar üçin berildi."
    if problem:
        raise serializers.ValidationError({"discount_request_id": problem})
    return discount


@transaction.atomic
def create_sale(
    seller, item_code: str, quantity: int, method: str, discount_id: int | None = None, **customer
) -> Order:
    """
    The price always comes from Logo Tiger, never from the phone that sends the sale.
    Only an approved discount lowers it.
    """
    product = sellable_product(item_code)
    price = Decimal(str(product["price"]))
    discount = None
    if discount_id is not None:
        discount = approved_discount(seller, discount_id, product["code"], quantity)
        price = discounted(price, discount.percent)
    order = Order.objects.create(
        seller=seller,
        created_by=seller,
        updated_by=seller,
        item_code=product["code"],
        item_name=product["name"],
        unit=product["unit"] or "",
        quantity=quantity,
        unit_price=price,
        amount=price * quantity,
        payment_method=method,
        **customer,
    )
    if discount is not None:
        discount.order = order
        discount.save(update_fields=["order"])
    notify(
        people_with(Panel.KASSIR, seller) + bosses_who_want("notifOrders", seller),
        Kind.ORDER,
        f"Täze satuw {order.code}",
        f"{product_label(order)}, {money(order.amount)} TMT. Satyjy: {display_name(seller)}",
        order.pk,
    )
    return order


def log_visit(seller, kind: str, phone: str, item_code: str = "", name: str = "") -> Lead:
    return Lead.objects.create(
        name=name or format_phone(phone) or "Müşderi",
        phone=normalize_phone(phone),
        source=LeadSource.WALK_IN,
        stage=LeadStage.NEW,
        visit_kind=kind,
        item_code=item_code,
        assigned_to=seller,
        created_by=seller,
        updated_by=seller,
    )


def start_of_day():
    return timezone.localtime().replace(hour=0, minute=0, second=0, microsecond=0)


def start_of_month():
    return start_of_day().replace(day=1)


class SellerView(AppView):
    permission_classes = (PanelAccess,)
    panel = Panel.SATYJY
    read_access = (AccessKey.SALES_ORDERS,)


@extend_schema(tags=["App: Seller"], responses={200: OpenApiTypes.OBJECT})
class DashboardView(SellerView):
    def get(self, request):
        me, today = request.user, start_of_day()
        sold = (
            Order.objects.filter(seller=me, created_at__gte=today)
            .exclude(status=OrderStatus.REJECTED)
            .aggregate(total=Sum("amount"), pieces=Sum("quantity"), orders=Count("id"))
        )
        visits = Lead.objects.filter(created_by=me, created_at__gte=today).exclude(visit_kind="")
        seen = visits.aggregate(
            all=Count("id"), inquiries=Count("id", filter=Q(visit_kind=VisitKind.INQUIRY))
        )
        pending = TaskProgress.objects.filter(
            staff=me, task__is_directive=True, task__is_deleted=False
        ).exclude(status=Status.COMPLETED).exclude(task__status__in=(Status.COMPLETED, Status.CANCELLED))
        own = own_bonus_or_none(me)
        return Response(
            {
                "sales_today": money(sold["total"]),
                "customers_served": sold["orders"] + seen["all"],
                "pending_tasks": pending.count(),
                "sold_count": sold["pieces"] or 0,
                "bought_count": sold["orders"],
                "inquiry_count": seen["inquiries"],
                "plan_tmt": daily_plan(me),
                # 0 and `bonus_missing` while Tiger is down; the rest of this page does not need Tiger
                "bonus_earned": money(own[0].total) if own else 0,
                "bonus_today_tmt": money(own[2]) if own else 0,
                "bonus_missing": own is None,
            }
        )


@extend_schema(tags=["App: Seller"], responses={200: OpenApiTypes.OBJECT})
class SalesView(SellerView):
    """The seller's own sales. Baslyk sees everyone's."""

    def get(self, request):
        orders = Order.objects.all() if request.user.is_baslyk else Order.objects.filter(
            seller=request.user
        )
        valid = orders.exclude(status=OrderStatus.REJECTED)
        today, month = start_of_day(), start_of_month()
        totals = valid.aggregate(
            today=Sum("amount", filter=Q(created_at__gte=today)),
            today_count=Count("id", filter=Q(created_at__gte=today)),
            month=Sum("amount", filter=Q(created_at__gte=month)),
            month_count=Count("id", filter=Q(created_at__gte=month)),
            cashier=Count("id", filter=Q(status=OrderStatus.PENDING_PAYMENT)),
            finished=Count("id", filter=Q(status__in=FINISHED)),
            all=Count("id"),
        )
        return Response(
            {
                "summary": {
                    "today_tmt": money(totals["today"]),
                    "today_count": totals["today_count"],
                    "plan_tmt": daily_plan(request.user),
                    "monthly_tmt": money(totals["month"]),
                    "monthly_count": totals["month_count"],
                    "ongoing_count": totals["all"] - totals["finished"],
                    "cashier_count": totals["cashier"],
                    "confirmed_count": totals["finished"],
                },
                "items": [self.item(order, today) for order in orders[:300]],
            }
        )

    @staticmethod
    def item(order: Order, today) -> dict:
        is_today = order.created_at >= today
        finished = order.status in FINISHED
        return {
            "id": str(order.pk),
            "code": order.code,
            "productName": product_label(order),
            "customerName": order.customer_name,
            "customerPhone": format_phone(order.customer_phone),
            "amountTmt": money(order.amount),
            "paymentMethod": SELLER_METHODS[order.payment_method],
            "dateLabel": f"Şu gün • {short_time(order.created_at)}"
            if is_today
            else timezone.localtime(order.created_at).strftime("%d.%m • %H:%M"),
            "statusLabel": STAGE_LABELS[order.status],
            "statusVariant": "success" if order.status in PAID_STATUSES else "warning",
            "isToday": is_today,
            "bucket": "confirmed" if finished else "ongoing",
        }

    @extend_schema(request=SaleInput, responses={201: OpenApiTypes.OBJECT})
    def post(self, request):
        data = self.read(SaleInput)
        order = create_sale(
            request.user,
            data["item_id"],
            data["quantity"],
            data["payment_method"],
            data.get("discount_request_id"),
            customer_name=data["customer_name"],
            customer_phone=normalize_phone(data["phone"]),
            address=data["address"],
            note=data["note"],
        )
        sale = {
            "id": str(order.pk),
            "code": order.code,
            "customer_name": order.customer_name,
            "phone": format_phone(order.customer_phone),
            "item_id": order.item_code,
            "quantity": order.quantity,
            "amount_tmt": money(order.amount),
            "payment_method": order.payment_method,
            "status": STAGE_LABELS[order.status],
            "address": order.address,
            "note": order.note,
            "created_at": order.created_at.isoformat(),
        }
        return Response({"success": True, "sale": sale}, status=status.HTTP_201_CREATED)


@extend_schema(tags=["App: Seller"])
class QuickLeadView(SellerView):
    @extend_schema(request=QuickLeadInput, responses={201: OpenApiTypes.OBJECT})
    def post(self, request):
        data = self.read(QuickLeadInput)
        name, item_code = data.get("customer_name", ""), data.get("item_id", "")
        lead = {
            "mode": data["mode"],
            "status_label": data.get("status_label", ""),
            "item_id": item_code,
            "phone": format_phone(data["phone"]),
        }
        if data["mode"] == "sale":
            order = create_sale(
                request.user,
                item_code,
                1,
                PaymentMethod.CASH,
                customer_name=name or "Müşderi",
                customer_phone=normalize_phone(data["phone"]),
            )
            lead.update(id=str(order.pk), amount_tmt=money(order.amount), created_at=order.created_at)
        else:
            visit = log_visit(request.user, data["mode"], data["phone"], item_code, name)
            lead.update(id=str(visit.pk), created_at=visit.created_at)
        return Response({"success": True, "lead": lead}, status=status.HTTP_201_CREATED)


@extend_schema(tags=["App: Seller"])
class CustomerVisitView(SellerView):
    @extend_schema(request=VisitInput, responses={201: OpenApiTypes.OBJECT})
    def post(self, request):
        data = self.read(VisitInput)
        log_visit(request.user, data["type"], data["phone"], data.get("item_id", ""))
        return Response({"success": True}, status=status.HTTP_201_CREATED)
