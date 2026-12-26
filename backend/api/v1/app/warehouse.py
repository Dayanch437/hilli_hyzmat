"""Warehouse panel: prepare and load paid orders."""

from django.db import transaction
from django.db.models import Q
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.response import Response

from crm.enums import OrderStatus
from crm.models import Order, OrderConflict
from tiger.services import get_products
from users.enums import AccessKey, Panel
from users.phones import format_phone

from .auth import display_name
from .common import AppView, PanelAccess, money, short_time
from .notifications import Kind, notify, people_with
from .orders import PEOPLE, get_order, product_label, reserved_stock
from .seller import INVENTORY_LIMIT, LOW_STOCK, start_of_day

WAITING = (OrderStatus.PAID, OrderStatus.PREPARED)
LABELS = {
    OrderStatus.PAID: "Bron edildi",
    OrderStatus.PREPARED: "Taýýarlanýar",
}
LOADED_LABEL = "Ýüklendi ✓"
ICONS = (("DIWAN", "sofa"), ("KRESLO", "sofa"), ("TROYKA", "sofa"), ("KRAWAT", "bed"),
         ("KROWAT", "bed"), ("SPALN", "bed"), ("MATRAS", "bed"), ("STOL", "table"),
         ("STUL", "table"), ("TABURET", "table"))


def icon(text: str) -> str:
    return next((kind for word, kind in ICONS if word in text.upper()), "cabinet")


def loading_orders():
    """Everything waiting, plus what was loaded today."""
    return (
        Order.objects.filter(Q(status__in=WAITING) | Q(loaded_at__gte=start_of_day()))
        .select_related(*PEOPLE)
        .order_by("paid_at")
    )


def pieces(order: Order) -> str:
    return f"{order.quantity} {(order.unit or 'sany').lower()}"


def loading_payload(order: Order) -> dict:
    driver = order.driver
    phone = format_phone(order.customer_phone)
    return {
        "id": str(order.pk),
        "orderCode": order.code,
        "title": f"Sargyt {order.code} • {product_label(order)}",
        "sku": order.item_code,
        "piecesText": pieces(order),
        # Shelves and vehicles are not recorded anywhere yet
        "zone": "",
        "shelfDetail": "",
        "driverName": display_name(driver) if driver else "",
        "driverPhone": format_phone(driver.phone_number) if driver else "",
        "vehicleLabel": "",
        "vehiclePlate": "",
        "customerLabel": f"{order.customer_name} ({phone})" if phone else order.customer_name,
        "address": order.delivery_address,
        "customerNote": order.extra_note,
        "paymentStatusText": f"✓ Kassada tassyklanan ({short_time(order.paid_at)})",
        "status": LABELS.get(order.status, LOADED_LABEL),
        "checklist": order.checklist,
        "driverConfirmText": f"Eltip beriji: {display_name(driver)}"
        if driver
        else "Eltip berijiniň kabul etmegine garaşylýar",
    }


class ChecklistInput(serializers.Serializer):
    itemId = serializers.CharField(max_length=50)
    checked = serializers.BooleanField()


class PrepareInput(serializers.Serializer):
    action = serializers.ChoiceField(choices=("prepare", "load"), required=False)


def tell_drivers(order: Order) -> None:
    notify(
        people_with(Panel.ELTIP_BERIJI, order.loaded_by),
        Kind.ORDER,
        f"Ýüklenen sargyt {order.code}",
        f"{product_label(order)}. Salgy: {order.delivery_address or 'ýazylmady'}",
        order.pk,
    )


class WarehouseView(AppView):
    permission_classes = (PanelAccess,)
    panel = Panel.SKLADCY
    read_access = (AccessKey.WAREHOUSE_STOCK,)


@extend_schema(tags=["App: Warehouse"], responses={200: OpenApiTypes.OBJECT})
class DashboardView(WarehouseView):
    """Stock comes from Logo Tiger. Goods received are not recorded in the app yet."""

    def get(self, request):
        reserved = reserved_stock()
        products = get_products(limit=INVENTORY_LIMIT)
        left = [(p, p["stock"] - reserved.get(p["code"], 0)) for p in products]
        low = sorted((row for row in left if row[1] <= LOW_STOCK), key=lambda row: row[1])
        orders = list(loading_orders())
        loaded = [o for o in orders if o.status not in WAITING]
        paid = Order.objects.exclude(status__in=(OrderStatus.PENDING_PAYMENT, OrderStatus.REJECTED))
        total, entered = paid.count(), paid.filter(tiger_entered_at__isnull=False).count()
        return Response(
            {
                "kpi": {
                    "totalStockCount": round(sum(stock for _, stock in left)),
                    "totalStockTypes": len(products),
                    "logoTigerSynced": total == entered,
                    "pendingLoadingCount": len(orders) - len(loaded),
                    "lowStockTypesCount": len(low),
                    "todayInCount": 0,
                    "todayOutCount": sum(o.quantity for o in loaded),
                },
                "orders": [
                    {
                        "id": str(o.pk),
                        "orderCode": o.code,
                        "sku": o.item_code,
                        "productName": o.item_name,
                        "variant": "",
                        "zone": "",
                        "quantityText": pieces(o),
                        "status": LABELS.get(o.status, LOADED_LABEL),
                        "iconType": icon(o.item_name),
                        "driverName": display_name(o.driver) if o.driver else "",
                        "customerName": o.customer_name,
                        "waybillNo": o.tiger_fiche_no,
                    }
                    for o in orders
                ],
                "inboundMovements": [],
                "outboundMovements": [
                    {
                        "id": str(o.pk),
                        "docCode": o.code,
                        "sku": o.item_code,
                        "productName": o.item_name,
                        "variant": "",
                        "zone": "",
                        "quantityText": f"-{pieces(o)}",
                        "type": "out",
                        "status": LOADED_LABEL,
                        "time": short_time(o.loaded_at),
                        "iconType": icon(o.item_name),
                    }
                    for o in loaded
                ],
                "lowStockItems": [
                    {
                        "id": p["code"],
                        "sku": p["code"],
                        "productName": p["name"],
                        "zone": "",
                        "remaining": money(stock),
                        "remainingText": f"{money(stock)} {(p['unit'] or 'sany').lower()} galdy",
                        "minLimit": LOW_STOCK,
                        "severity": "critical" if stock <= 0 else "warning",
                    }
                    for p, stock in low[:50]
                ],
                "logoTigerStatus": {
                    "syncedPercent": round(100 * entered / total) if total else 100,
                    "statusText": f"{total - entered} sargyt Logo Tiger-a girizilmeli"
                    if total > entered
                    else "Ähli sargytlar girizildi",
                    "lastSyncTime": "",
                },
            }
        )


@extend_schema(tags=["App: Warehouse"], responses={200: OpenApiTypes.OBJECT})
class LoadingView(WarehouseView):
    def get(self, request):
        orders = list(loading_orders())
        reserved = sum(o.status == OrderStatus.PAID for o in orders)
        preparing = sum(o.status == OrderStatus.PREPARED for o in orders)
        loaded = len(orders) - reserved - preparing
        return Response(
            {
                "kpi": {
                    "pendingOrders": reserved + preparing,
                    "packedOrders": preparing,
                    "loadedToday": loaded,
                    "assignedVehicles": len({o.driver_id for o in orders if o.driver_id}),
                },
                "tabCounts": {
                    "all": len(orders),
                    "preparing": preparing,
                    "reserved": reserved,
                    "loaded": loaded,
                },
                "orders": [loading_payload(o) for o in orders],
            }
        )


@extend_schema(tags=["App: Warehouse"], responses={200: OpenApiTypes.OBJECT})
class ChecklistView(WarehouseView):
    @extend_schema(request=ChecklistInput)
    @transaction.atomic
    def patch(self, request, pk: int):
        data, order = self.read(ChecklistInput), get_order(pk)
        if order.status not in WAITING:
            raise OrderConflict(order.code)
        if data["itemId"] not in {step["id"] for step in order.checklist}:
            raise serializers.ValidationError({"itemId": "Beýle ädim ýok."})
        order.checklist = [
            {**step, "checked": data["checked"]} if step["id"] == data["itemId"] else step
            for step in order.checklist
        ]
        order.updated_by = request.user
        order.save(update_fields=["checklist", "updated_by", "updated_at"])
        return Response({"success": True, "order": loading_payload(order)})


@extend_schema(tags=["App: Warehouse"], responses={200: OpenApiTypes.OBJECT})
class DispatchView(WarehouseView):
    @extend_schema(request=None)
    @transaction.atomic
    def post(self, request, pk: int):
        order = get_order(pk)
        order.load(request.user)
        tell_drivers(order)
        return Response(
            {
                "success": True,
                "message": f"Sargyt {order.code} ulaga ýüklendi diýip bellenildi",
                "order": loading_payload(order),
            }
        )


@extend_schema(tags=["App: Warehouse"], responses={200: OpenApiTypes.OBJECT})
class PrepareView(WarehouseView):
    """Without an action: one stage forward (reserved, being prepared, loaded)."""

    @extend_schema(request=PrepareInput)
    @transaction.atomic
    def post(self, request, pk: int):
        action, order = self.read(PrepareInput).get("action"), get_order(pk)
        if action == "load" or (action is None and order.status == OrderStatus.PREPARED):
            order.load(request.user)
            tell_drivers(order)
            message = f"{order.code} ({order.item_name}) üstünlikli ýüklendi"
        else:
            order.prepare(request.user)
            message = f"{order.code} taýýarlanýar"
        return Response({"success": True, "message": message, "order": loading_payload(order)})
