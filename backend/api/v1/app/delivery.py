"""Driver panel. Loaded orders wait for any driver; the one who takes an order owns it."""

from django.db import transaction
from django.db.models import Count, Q
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from django.urls import reverse
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.response import Response

from crm.enums import OrderStatus
from crm.models import Order, OrderConflict, OrderPhoto, ToolsCheck, VehicleIssue
from users.enums import Panel
from users.phones import format_phone

from .auth import display_name
from .checklists import simple_payload, todays_entries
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
    orders = (
        Order.objects.filter(status__in=STATUS)
        .exclude(loaded_at=None)
        .prefetch_related("photos")
    )
    if user.is_baslyk:
        return orders
    return orders.filter(Q(driver=user) | Q(driver=None, status=OrderStatus.LOADED))


def todays(orders):
    """Open orders of any age, and the ones finished today."""
    return orders.filter(~Q(status__in=DONE) | Q(installed_at__gte=start_of_day())).order_by(
        "loaded_at"
    )


def order_payload(order: Order) -> dict:
    photos = [p for p in order.photos.all() if not p.is_signature]
    return {
        "id": str(order.pk),
        "code": order.code,
        "productName": product_label(order),
        "colorVariant": "",
        "productDetails": product_label(order),
        "customerName": order.customer_name,
        "customerPhone": format_phone(order.customer_phone),
        "address": order.delivery_address,
        "customerNote": order.extra_note,
        "floorInfo": "",
        "status": STATUS[order.status],
        "loadedAt": short_time(order.loaded_at),
        "departedAt": short_time(order.departed_at),
        "installedAt": short_time(order.installed_at),
        "signatureCaptured": order.signed_at is not None,
        "signatureAt": short_time(order.signed_at),
        "issueNote": order.delivery_note,
        "hasPhotoProof": bool(photos),
        "photoCount": len(photos),
        "photoUploadedAt": short_time(photos[-1].created_at) if photos else "",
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
        payloads = [order_payload(o) for o in orders]
        return Response(
            {
                "kpi": {
                    "todayTotalOrders": len(orders),
                    "completedOrders": finished,
                    "inTransitOrders": on_way,
                    "pendingOrders": len(waiting),
                    "loadedFurnitureSets": sum(o.quantity for o in waiting),
                    "loadedFurnitureSummary": ", ".join(o.item_name for o in waiting[:3]),
                    "installedPhotoCount": sum(p["photoCount"] for p in payloads),
                    "dailyDistanceKm": 0,
                    "vehicleRouteSummary": "",
                    "satisfactionPct": 0,
                    "todayBonusTmt": 0,
                    "ordersBadgeCount": len(orders) - finished,
                    "photosBadgeCount": sum(
                        o.status in DONE and not p["hasPhotoProof"]
                        for o, p in zip(orders, payloads, strict=True)
                    ),
                },
                "orders": payloads,
                "checklist": [simple_payload(e) for e in todays_entries(request.user, self.panel)],
            }
        )


@extend_schema(tags=["App: Delivery"], responses={200: OpenApiTypes.OBJECT})
class StepView(DeliveryView):
    @extend_schema(request=StepInput)
    @transaction.atomic
    def patch(self, request, pk: int):
        step, order = self.read(StepInput)["step"], self.order(pk)
        if step == "photo_uploaded":
            if not order.photos.filter(is_signature=False).exists():
                raise serializers.ValidationError({"step": "Ilki suraty ýükläň."})
            return self.done(order, "Surat ýüklendi")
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


PHOTO_LIMIT = 10 * 1024 * 1024
MAX_PHOTOS = 20


def image_type(head: bytes) -> str | None:
    """Recognise the image by its first bytes; names and headers can lie."""
    if head.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if head.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "webp"
    return None


class PhotoInput(serializers.Serializer):
    label = serializers.CharField(max_length=255, required=False, allow_blank=True)
    kind = serializers.ChoiceField(choices=("photo", "signature"), default="photo")
    file = serializers.FileField(
        error_messages={"required": "Surat faýly gelmedi. Programma suratyň özüni ugratmaly."}
    )

    def validate_file(self, file):
        if file.size > PHOTO_LIMIT:
            raise serializers.ValidationError("Surat 10 MB-dan uly bolmaly däl.")
        kind = image_type(file.read(16))
        file.seek(0)
        if kind is None:
            raise serializers.ValidationError("Diňe JPG, PNG ýa-da WEBP surat.")
        file.name = f"photo.{kind}"
        return file


def photo_order_payload(order: Order) -> dict:
    files = list(order.photos.all())
    photos = [p for p in files if not p.is_signature]
    assets = [
        {
            "id": str(p.pk),
            "label": p.label or ("Kabul ediş goly" if p.is_signature else "Gurnalan mebel"),
            "timestamp": short_time(p.created_at),
            "kind": "signature" if p.is_signature else "photo",
            "previewTheme": "signature" if p.is_signature else "sofa",
            "url": reverse("app-photo-file", kwargs={"pk": p.pk}),
        }
        for p in files
    ]
    if order.signed_at:
        assets.append(
            {
                "id": f"s-{order.pk}",
                "label": "Kabul eden adam",
                "timestamp": short_time(order.signed_at),
                "kind": "signature",
                "previewTheme": "signature",
                "signerName": order.signer_name,
            }
        )
    finished = order.status in DONE
    state = "approved" if photos else "awaiting_photo" if finished else "pending"
    badge = {"approved": "✓ Surat bar", "awaiting_photo": "Surat garaşylýar", "pending": "Eltilmeli"}
    payload = {
        "id": str(order.pk),
        "code": order.code,
        "productName": product_label(order),
        "customerName": order.customer_name,
        "customerPhone": format_phone(order.customer_phone),
        "address": order.delivery_address,
        "customerNote": order.extra_note,
        "status": state,
        "statusBadge": badge[state],
        "metaSummary": f"{len(photos)} surat" + (" + kabul eden adam" if order.signed_at else ""),
        "reportSentToBoss": False,
        "assets": assets,
    }
    if photos:
        payload["approvedAt"] = short_time(photos[-1].created_at)
    return payload


@extend_schema(tags=["App: Delivery"], responses={200: OpenApiTypes.OBJECT})
class PhotosView(DeliveryView):
    def get(self, request):
        orders = [photo_order_payload(o) for o in todays(driver_orders(request.user))]
        states = [o["status"] for o in orders]
        have, signed = states.count("approved"), sum(
            any(a["kind"] == "signature" for a in o["assets"]) for o in orders
        )
        return Response(
            {
                "kpi": {
                    "todayRatioLabel": f"{have} / {len(orders)}",
                    "todaySub": "Suraty bar sargytlar",
                    "approvedCountLabel": str(have),
                    "approvedSub": "Surat ýüklendi",
                    "pendingCountLabel": str(len(orders) - have),
                    "pendingSub": "Surat garaşylýar",
                    "signaturesCountLabel": str(signed),
                    "signaturesSub": "Kabul edilen",
                },
                "orders": orders,
            }
        )


@extend_schema(tags=["App: Delivery"], responses={201: OpenApiTypes.OBJECT})
class PhotoUploadView(DeliveryView):
    """multipart/form-data with `file`; the app does not send the file yet."""

    @extend_schema(request={"multipart/form-data": PhotoInput})
    @transaction.atomic
    def post(self, request, pk: int):
        data, order = self.read(PhotoInput), self.order(pk)
        if order.driver_id is None:
            raise OrderConflict(order.code)  # take the order first
        if order.photos.count() >= MAX_PHOTOS:
            raise serializers.ValidationError({"file": f"Bir sargyda iň köp {MAX_PHOTOS} surat."})
        OrderPhoto.objects.create(
            order=order,
            file=data["file"],
            label=data.get("label", ""),
            is_signature=data["kind"] == "signature",
            uploaded_by=request.user,
        )
        fresh = Order.objects.prefetch_related("photos").get(pk=order.pk)
        return Response(
            {"success": True, "order": photo_order_payload(fresh), "message": "Surat ýüklendi"},
            status=status.HTTP_201_CREATED,
        )


@extend_schema(tags=["App: Delivery"], responses={200: OpenApiTypes.BINARY})
class PhotoFileView(AppView):
    """The picture itself: for the order's driver, seller and Baslyk."""

    def get(self, request, pk: int):
        photos = OrderPhoto.objects.filter(order__is_deleted=False)
        if not request.user.is_baslyk:
            photos = photos.filter(Q(order__driver=request.user) | Q(order__seller=request.user))
        photo = get_object_or_404(photos, pk=pk)
        response = FileResponse(photo.file.open("rb"))
        response["Cache-Control"] = "private, no-store"
        response["X-Content-Type-Options"] = "nosniff"
        return response


@extend_schema(tags=["App: Delivery"], responses={200: OpenApiTypes.OBJECT})
class RouteView(DeliveryView):
    """No map positions are recorded, so no stops: the app would open a wrong place."""

    def get(self, request):
        orders = list(todays(driver_orders(request.user)))
        left = sum(o.status not in DONE for o in orders)
        vehicle = getattr(request.user, "vehicle", None)
        return Response(
            {
                "kpi": {
                    "totalDistanceLabel": "",
                    "totalStopsSummary": f"{len(orders)} sargyt",
                    "currentStatusLabel": f"{left} galdy",
                    "currentStatusSub": "",
                    "etaLabel": "",
                    "etaSub": "",
                    "vehicleLabel": vehicle.name if vehicle else "",
                    "vehicleSub": vehicle.plate if vehicle else "",
                },
                "optimized": False,
                "etaOverlay": {"title": "Salgylaryň kartadaky ýeri girizilmedi", "distanceEta": "",
                               "traffic": ""},
                "stops": [],
            }
        )


@extend_schema(tags=["App: Delivery"], responses={200: OpenApiTypes.OBJECT})
class VehicleToolsView(DeliveryView):
    """The driver's vehicle and tools as Baslyk entered them in the admin site."""

    def get(self, request):
        vehicle = getattr(request.user, "vehicle", None)
        lines = [x.strip() for x in vehicle.details.splitlines() if x.strip()] if vehicle else []
        tools = [x.strip() for x in vehicle.tools.splitlines() if x.strip()] if vehicle else []
        check = (
            vehicle.tool_checks.filter(checked_at__gte=start_of_day()).select_related("staff").first()
            if vehicle
            else None
        )
        issues = VehicleIssue.objects.filter(vehicle=vehicle, is_resolved=False) if vehicle else None
        open_issues = (
            issues.aggregate(tools=Count("id", filter=Q(is_tools=True)))["tools"] if vehicle else 0
        )
        checked = f"✓ Barlandy • {short_time(check.checked_at)}" if check else "Barlanmady"
        return Response(
            {
                "kpi": {
                    "vehicleName": vehicle.name if vehicle else "Ulag bellenmedi",
                    "vehicleSub": vehicle.plate if vehicle else "",
                    "fuelLevel": "",
                    "fuelSub": "",
                    "todayDistance": "",
                    "odometerSub": "",
                    "toolsStatus": f"{len(tools)} gural",
                    "toolsSub": f"{open_issues} açyk kemçilik" if open_issues else checked,
                },
                "vehicleTitle": str(vehicle) if vehicle else "",
                "vehiclePlate": vehicle.plate if vehicle else "",
                "vehicleModelLabel": vehicle.name if vehicle else "",
                "specs": [
                    {"label": label.strip(), "value": value.strip()}
                    for label, _, value in (line.partition(":") for line in lines)
                ],
                "checklist": [],
                "toolBagTitle": "Gurnama gurallary",
                "toolKitSub": f"{len(tools)} gural",
                "confirmedBadge": checked,
                "confirmedNote": f"{display_name(check.staff)} barlady" if check else "",
                "tools": [
                    {"id": str(n), "name": name, "qty": "", "status": "Bar", "note": ""}
                    for n, name in enumerate(tools, 1)
                ],
            }
        )


@extend_schema(tags=["App: Delivery"], responses={200: OpenApiTypes.OBJECT})
class ToolsConfirmView(DeliveryView):
    @extend_schema(request=None)
    def post(self, request):
        vehicle = getattr(request.user, "vehicle", None)
        if vehicle is None:
            raise serializers.ValidationError({"detail": "Size ulag bellenmedi."})
        check = ToolsCheck.objects.create(vehicle=vehicle, staff=request.user)
        return Response(
            {"success": True, "confirmedAt": short_time(check.checked_at),
             "message": "Gurallar barlandy"}
        )


class IssueInput(serializers.Serializer):
    category = serializers.ChoiceField(choices=("vehicle", "tools"))
    title = serializers.CharField(max_length=255)
    description = serializers.CharField(max_length=4000, required=False, allow_blank=True)


@extend_schema(tags=["App: Delivery"], responses={201: OpenApiTypes.OBJECT})
class ReportIssueView(DeliveryView):
    """Saved for Baslyk in the admin site."""

    @extend_schema(request=IssueInput)
    def post(self, request):
        data = self.read(IssueInput)
        VehicleIssue.objects.create(
            vehicle=getattr(request.user, "vehicle", None),
            reported_by=request.user,
            is_tools=data["category"] == "tools",
            title=data["title"],
            description=data.get("description", ""),
        )
        return Response(
            {"success": True, "message": "Kemçilik ýazyldy"}, status=status.HTTP_201_CREATED
        )


@extend_schema(tags=["App: Delivery"], responses={200: OpenApiTypes.OBJECT})
class VehiclesView(DeliveryView):
    """Live positions for the map. No GPS is connected, so the list is empty."""

    def get(self, request):
        return Response([])
