"""Driver panel. Loaded orders wait for any driver; the one who takes an order owns it."""

from django.db import transaction
from django.db.models import Q
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.response import Response

from crm.enums import OrderStatus
from crm.models import Order
from users.enums import Panel
from users.phones import format_phone

from .common import AppView, PanelAccess, short_time
from .orders import get_order, product_label
from .seller import start_of_day

STATUS = {
    OrderStatus.LOADED: "Ýüklenen",
    OrderStatus.ON_WAY: "Ýolda",
    OrderStatus.INSTALLED: "Gurnaldy",
    OrderStatus.COMPLETED: "Gurnaldy",
}
DONE = (OrderStatus.INSTALLED, OrderStatus.COMPLETED)


def driver_orders(user):
    """Free loaded orders and the driver's own. Baslyk sees all of them."""
    orders = Order.objects.filter(status__in=STATUS).exclude(loaded_at=None)
    if user.is_baslyk:
        return orders
    return orders.filter(Q(driver=user) | Q(driver=None, status=OrderStatus.LOADED))


def todays(orders):
    """Open orders of any age, and the ones finished today."""
    return orders.filter(~Q(status__in=DONE) | Q(installed_at__gte=start_of_day())).order_by(
        "loaded_at"
    )


def order_payload(order: Order) -> dict:
    return {
        "id": str(order.pk),
        "code": order.code,
        "productName": product_label(order),
        "colorVariant": "",
        "productDetails": product_label(order),
        "customerName": order.customer_name,
        "customerPhone": format_phone(order.customer_phone),
        "address": order.note,
        "floorInfo": "",
        "status": STATUS[order.status],
        "loadedAt": short_time(order.loaded_at),
        "departedAt": short_time(order.departed_at),
        "installedAt": short_time(order.installed_at),
        "signatureCaptured": order.signed_at is not None,
        "signatureAt": short_time(order.signed_at),
        "issueNote": order.delivery_note,
        # Photos wait until the app uploads real files
        "hasPhotoProof": False,
        "photoCount": 0,
        "distanceKm": 0,
        "isMine": order.driver_id is not None,
    }


class StepInput(serializers.Serializer):
    step = serializers.ChoiceField(choices=("loaded", "departed", "installed", "photo_uploaded"))


class CompleteInput(serializers.Serializer):
    note = serializers.CharField(max_length=2000, required=False, allow_blank=True)


class SignatureInput(serializers.Serializer):
    signerName = serializers.CharField(max_length=255)
    method = serializers.CharField(max_length=50, required=False, allow_blank=True)


class DeliveryView(AppView):
    permission_classes = (PanelAccess,)
    panel = Panel.ELTIP_BERIJI
    write_access = ()  # doing the delivery itself never depends on the createEdit switch

    def order(self, pk: int) -> Order:
        return get_order(pk, driver_orders(self.request.user))

    @staticmethod
    def done(order: Order, message: str) -> Response:
        return Response({"success": True, "order": order_payload(order), "message": message})


@extend_schema(tags=["App: Delivery"], responses={200: OpenApiTypes.OBJECT})
class OrdersView(DeliveryView):
    def get(self, request):
        return Response([order_payload(o) for o in todays(driver_orders(request.user))])


@extend_schema(tags=["App: Delivery"], responses={200: OpenApiTypes.OBJECT})
class DashboardView(DeliveryView):
    def get(self, request):
        orders = list(todays(driver_orders(request.user)))
        finished = sum(o.status in DONE for o in orders)
        on_way = sum(o.status == OrderStatus.ON_WAY for o in orders)
        waiting = [o for o in orders if o.status == OrderStatus.LOADED]
        return Response(
            {
                "kpi": {
                    "todayTotalOrders": len(orders),
                    "completedOrders": finished,
                    "inTransitOrders": on_way,
                    "pendingOrders": len(waiting),
                    "loadedFurnitureSets": sum(o.quantity for o in waiting),
                    "loadedFurnitureSummary": ", ".join(o.item_name for o in waiting[:3]),
                    "installedPhotoCount": 0,
                    "dailyDistanceKm": 0,
                    "vehicleRouteSummary": "",
                    "satisfactionPct": 0,
                    "todayBonusTmt": 0,
                    "ordersBadgeCount": len(orders) - finished,
                    "photosBadgeCount": 0,
                },
                "orders": [order_payload(o) for o in orders],
                "checklist": [],
            }
        )


@extend_schema(tags=["App: Delivery"], responses={200: OpenApiTypes.OBJECT})
class StepView(DeliveryView):
    @extend_schema(request=StepInput)
    @transaction.atomic
    def patch(self, request, pk: int):
        step, order = self.read(StepInput)["step"], self.order(pk)
        if step == "photo_uploaded":
            raise serializers.ValidationError({"step": "Surat ýüklemek heniz birikdirilmedi."})
        if step == "loaded":
            order.take(request.user)
            return self.done(order, "Ammardan mebel ýüklenendigi bellendi")
        if step == "departed":
            order.depart(request.user)
            return self.done(order, "Ýola çykyldy")
        order.install(request.user)
        return self.done(order, "Sargyt gurnaldy")


@extend_schema(tags=["App: Delivery"], responses={200: OpenApiTypes.OBJECT})
class CompleteView(DeliveryView):
    @extend_schema(request=CompleteInput)
    @transaction.atomic
    def post(self, request, pk: int):
        order = self.order(pk)
        order.complete(request.user, self.read(CompleteInput).get("note", ""))
        return self.done(order, f"Sargyt {order.code} tamamlandy")


@extend_schema(tags=["App: Delivery"], responses={200: OpenApiTypes.OBJECT})
class SignatureView(DeliveryView):
    """Records who received the goods and when. The app sends no signature image."""

    @extend_schema(request=SignatureInput)
    @transaction.atomic
    def post(self, request, pk: int):
        order = self.order(pk)
        order.sign(request.user, self.read(SignatureInput)["signerName"])
        return self.done(order, f"{order.signer_name} kabul etdi")
