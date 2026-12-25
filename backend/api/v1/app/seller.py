"""Seller panel: live stock, sales sent to the cashier, walk-in customers."""

from django.db.models import Count, Q, Sum
from django.http import Http404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers, status
from rest_framework.response import Response

from crm.enums import LeadSource, LeadStage, OrderStatus, PaymentMethod, VisitKind
from crm.models import Lead, Order
from hr.enums import Status
from hr.models import TaskProgress
from tiger.services import get_product, get_products
from users.enums import AccessKey, Panel
from users.phones import format_phone, normalize_phone

from .common import AppView, PanelAccess, money, short_time
from .orders import PAID_STATUSES, product_label, reserved_stock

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
    note = serializers.CharField(max_length=2000, required=False, allow_blank=True)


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


def create_sale(seller, item_code: str, quantity: int, method: str, **customer) -> Order:
    """The price always comes from Logo Tiger, never from the phone that sends the sale."""
    product = get_product(item_code)
    if product is None:
        raise serializers.ValidationError({"item_id": "Bu haryt Logo Tiger-da tapylmady."})
    if not product["price"] or product["price"] <= 0:
        raise serializers.ValidationError({"item_id": "Bu harydyň Logo Tiger-da bahasy ýok."})
    return Order.objects.create(
        seller=seller,
        created_by=seller,
        updated_by=seller,
        item_code=product["code"],
        item_name=product["name"],
        unit=product["unit"] or "",
        quantity=quantity,
        unit_price=product["price"],
        amount=round(product["price"] * quantity, 2),
        payment_method=method,
        **customer,
    )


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
        return Response(
            {
                "sales_today": money(sold["total"]),
                "customers_served": sold["orders"] + seen["all"],
                "pending_tasks": pending.count(),
                "sold_count": sold["pieces"] or 0,
                "bought_count": sold["orders"],
                "inquiry_count": seen["inquiries"],
                # No sales plans or bonus rules exist yet
                "plan_tmt": 0,
                "bonus_earned": 0,
                "bonus_today_tmt": 0,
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
                    "plan_tmt": 0,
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
            customer_name=data["customer_name"],
            customer_phone=normalize_phone(data["phone"]),
            note=data.get("note", ""),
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
