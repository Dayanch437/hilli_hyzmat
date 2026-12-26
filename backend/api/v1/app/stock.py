"""Warehouse pages about stock: products, movements, comparison with Tiger, inventory counts."""

from datetime import date, datetime, timedelta
from decimal import Decimal

from django.db import IntegrityError, transaction
from django.db.models import Q, Sum
from django.http import Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers, status
from rest_framework.response import Response

from crm.models import CountLine, InventoryCount, ItemPlace, Order, StockMovement
from hr.models import Task, TaskProgress
from purchasing.models import PurchaseRequest
from tiger.services import get_product, get_products
from users.enums import Roles
from users.models import Staff

from .auth import display_name
from .checks import tiger_latency_ms
from .common import NotAvailable, money, short_time
from .notifications import Kind, notify
from .orders import reserved_stock
from .seller import INVENTORY_LIMIT, LOW_STOCK, start_of_month
from .warehouse import WarehouseView, icon, pieces

CATEGORY_WORDS = (
    ("sofas", ("DIWAN", "KRESLO", "TROYKA", "PUFIK")),
    ("bedroom", ("SPALN", "MATRAS", "KRAWAT", "KROWAT")),
    ("kitchen", ("STOL", "STUL", "TABURET", "KUHNI", "ASHHANA")),
)
ZONE_GROUPS = {"A": "A-Zolagy", "B": "B-Zolagy", "C": "C-Zolagy"}
RECEIVED, LOADED = "Kabul edildi", "Ýüklendi"
SAME, DIFFERENT = "Gabat gelýär", "Tapawut bar"


def category_key(product: dict) -> str:
    text = f"{product['category']} {product['name']}".upper()
    return next((key for key, words in CATEGORY_WORDS if any(w in text for w in words)), "cabinets")


def zone_group(zone: str) -> str:
    return ZONE_GROUPS.get(zone.strip()[:1].upper(), "")


def gone_stock() -> dict[str, int]:
    """Pieces that already left the building although Tiger still counts them."""
    rows = (
        Order.objects.filter(tiger_entered_at=None, loaded_at__isnull=False)
        .exclude(item_code="")
        .values_list("item_code")
        .annotate(total=Sum("quantity"))
        .order_by()
    )
    return dict(rows)


class InboundInput(serializers.Serializer):
    productName = serializers.CharField(max_length=255)
    sku = serializers.CharField(max_length=64, required=False, allow_blank=True)
    variant = serializers.CharField(max_length=255, required=False, allow_blank=True)
    zone = serializers.CharField(max_length=100, required=False, allow_blank=True)
    quantity = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=Decimal("0.01"))
    supplier = serializers.CharField(max_length=255, required=False, allow_blank=True)


class MovementInput(serializers.Serializer):
    type = serializers.ChoiceField(choices=("in", "out"))
    productName = serializers.CharField(max_length=255)
    sku = serializers.CharField(max_length=64, required=False, allow_blank=True)
    sourceOrOrder = serializers.CharField(max_length=255, required=False, allow_blank=True)
    quantityText = serializers.CharField(max_length=50)
    zone = serializers.CharField(max_length=100, required=False, allow_blank=True)
    waybillNo = serializers.CharField(max_length=64, required=False, allow_blank=True)

    def validate_quantityText(self, value):
        """The app sends text such as "+3 sany"."""
        number = "".join(c for c in value.replace(",", ".") if c.isdigit() or c == ".")
        try:
            quantity = Decimal(number)
        except ArithmeticError:
            quantity = Decimal(0)
        if not 0 < quantity < 10**8:
            raise serializers.ValidationError("Mukdary dogry giriziň.")
        return quantity.quantize(Decimal("0.01"))


class SupplierOrderInput(serializers.Serializer):
    itemIds = serializers.ListField(
        child=serializers.CharField(max_length=64), required=False, max_length=200
    )
    note = serializers.CharField(max_length=2000, required=False, allow_blank=True)


class PlaceInput(serializers.Serializer):
    zone = serializers.CharField(max_length=100, required=False, allow_blank=True)
    stockDelta = serializers.FloatField(required=False)


class ScanInput(serializers.Serializer):
    skuOrBarcode = serializers.CharField(max_length=100)
    physicalQty = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0)


class FinalizeInput(serializers.Serializer):
    syncLogoTiger = serializers.BooleanField(default=False)
    startNew = serializers.BooleanField(default=False)


@extend_schema(tags=["App: Warehouse"], responses={200: OpenApiTypes.OBJECT})
class InventoryView(WarehouseView):
    @extend_schema(
        parameters=[OpenApiParameter(n, OpenApiTypes.STR) for n in ("category", "zone", "search")]
    )
    def get(self, request):
        query = request.query_params
        search = (query.get("search") or "").strip() or None
        reserved = reserved_stock()
        places = {p.item_code: p for p in ItemPlace.objects.all()}
        items = []
        for product in get_products(search=search, limit=INVENTORY_LIMIT):
            place = places.get(product["code"])
            zone, limit = (place.zone, place.min_limit) if place else ("", LOW_STOCK)
            held = reserved.get(product["code"], 0)
            left = product["stock"] - held
            state = "Pes galyndy" if left <= 0 else "Az galdy" if left <= limit else "Ýeterlik"
            items.append(
                {
                    "sku": product["code"],
                    "productName": product["name"],
                    "categoryLabel": product["category"] or "Beýlekiler",
                    "categoryKey": category_key(product),
                    "zone": zone,
                    "zoneGroup": zone_group(zone),
                    "stockCount": money(product["stock"]),
                    "reservedCount": held,
                    "minLimit": limit,
                    "status": state,
                    "logoTigerCode": product["code"],
                    "lastInboundDate": "",
                    "barcode": "",
                    "iconType": icon(f"{product['category']} {product['name']}"),
                }
            )
        keys = [item["categoryKey"] for item in items]
        low = [item for item in items if item["status"] != "Ýeterlik"]
        total = sum(item["stockCount"] for item in items)
        held = sum(item["reservedCount"] for item in items)
        response = {
            "kpi": {
                "totalStock": money(total),
                "totalTypes": len(items),
                "availableStock": money(total - held),
                "reservedStock": held,
                "lowStockTypes": len(low),
            },
            "tabCounts": {
                "all": len(items),
                **{key: keys.count(key) for key in ("sofas", "bedroom", "kitchen")},
                "lowStock": len(low),
            },
        }
        category, zone = query.get("category"), query.get("zone")
        if category == "low-stock":
            items = low
        elif category and category != "all":
            items = [i for i in items if i["categoryKey"] == category]
        if zone and zone != "all":
            items = [i for i in items if zone[:1].upper() == i["zoneGroup"][:1]]
        return Response({**response, "items": items})

    @extend_schema(request=None, responses={409: OpenApiTypes.OBJECT})
    def post(self, request):
        raise NotAvailable("Täze haryt diňe Logo Tiger-da açylýar.")


@extend_schema(tags=["App: Warehouse"], responses={200: OpenApiTypes.OBJECT})
class PlaceView(WarehouseView):
    @extend_schema(request=PlaceInput)
    def patch(self, request, code: str):
        data = self.read(PlaceInput)
        if data.get("stockDelta"):
            raise serializers.ValidationError(
                {"detail": "Galyndy diňe Logo Tiger-da üýtgedilýär."}
            )
        product = get_product(code)
        if product is None:
            raise Http404
        if "zone" in data:
            ItemPlace.objects.update_or_create(item_code=code, defaults={"zone": data["zone"]})
        return Response({"success": True, "message": f"{product['name']}: ýeri ýatda saklandy"})


def record(request, **fields) -> StockMovement:
    return StockMovement.objects.create(created_by=request.user, **fields)


@extend_schema(tags=["App: Warehouse"], responses={201: OpenApiTypes.OBJECT})
class InboundView(WarehouseView):
    """Notes received goods. The stock itself grows when they are entered in Tiger."""

    @extend_schema(request=InboundInput)
    def post(self, request):
        data = self.read(InboundInput)
        name = f"{data['productName']} {data.get('variant', '')}".strip()
        movement = record(
            request,
            is_inbound=True,
            item_code=data.get("sku", ""),
            item_name=name[:255],
            quantity=data["quantity"],
            source=data.get("supplier", ""),
            zone=data.get("zone", ""),
        )
        return Response(
            {
                "success": True,
                "message": f"{movement.code} kabul edildi. Galyndy Logo Tiger-a girizilenden soň artar.",
            },
            status=status.HTTP_201_CREATED,
        )


@extend_schema(tags=["App: Warehouse"], responses={201: OpenApiTypes.OBJECT})
class SupplierOrderView(WarehouseView):
    """
    Every product becomes a request on the purchasing page. Purchasing and logistics, or
    Baslyk if there are none, also get one task.
    """

    @extend_schema(request=SupplierOrderInput)
    @transaction.atomic
    def post(self, request):
        data = self.read(SupplierOrderInput)
        codes = data.get("itemIds", [])
        lines, asked = [], []
        for code in codes[:50]:
            product = get_product(code)
            asked.append(
                PurchaseRequest(
                    created_by=request.user,
                    product=product["name"] if product else code,
                    sku=code,
                    category=(product or {}).get("category") or "",
                    note=data.get("note", ""),
                    stock_then=product["stock"] if product else None,
                    stock_unit=(product or {}).get("unit") or "",
                )
            )
            lines.append(f"• {product['name']} ({code})" if product else f"• {code}")
        note = data.get("note", "").strip()
        if not lines and not note:
            raise serializers.ValidationError({"detail": "Haryt saýlaň ýa-da bellik ýazyň."})
        if not asked:
            asked = [PurchaseRequest(created_by=request.user, product=note[:255], note=note)]
        PurchaseRequest.objects.bulk_create(asked)

        active = Staff.objects.filter(is_active=True)
        buyers = list(
            active.filter(
                roles__name__in=(Roles.SATYN_ALMA, Roles.LOGISTIKACY), roles__is_enabled=True
            ).distinct()
        ) or list(active.filter(roles__name=Roles.BASLYK).distinct())
        text = "\n".join(["Üpjün edijä sargyt:", *lines, note]).strip()
        task = Task.objects.create(
            title=text.replace("\n", " ")[:255],
            description=text,
            is_directive=True,
            audience="Satyn alma",
            audience_role="Satyn alma bölümi",
            created_by=request.user,
            updated_by=request.user,
        )
        task.assigned_to.set(buyers)
        TaskProgress.objects.bulk_create(TaskProgress(task=task, staff=b) for b in buyers)
        others = [b for b in buyers if b.pk != request.user.pk]
        notify(others, Kind.TASK, f"Skladdan talap: {display_name(request.user)}", text, task.pk)
        return Response(
            {"success": True, "message": f"Sargyt haýyşy {len(buyers)} işgäre ugradyldy"},
            status=status.HTTP_201_CREATED,
        )


def movement_rows(since, until=None) -> list[dict]:
    """Noted movements plus orders loaded through the app, newest first."""
    window = Q(created_at__gte=since) & (Q(created_at__lt=until) if until else Q())
    loaded = Q(loaded_at__gte=since) & (Q(loaded_at__lt=until) if until else Q())
    rows = [
        {
            "at": m.created_at,
            "id": f"m-{m.pk}",
            "code": m.code,
            "type": "in" if m.is_inbound else "out",
            "productName": m.item_name,
            "sku": m.item_code,
            "sourceOrOrder": m.source,
            "quantityText": f"{'+' if m.is_inbound else '-'}{money(m.quantity)}",
            "quantityNum": money(m.quantity),
            "zone": m.zone,
            "waybillNo": m.waybill_no or m.tiger_fiche_no,
            "status": RECEIVED if m.is_inbound else LOADED,
            "syncedLogoTiger": m.tiger_entered_at is not None,
        }
        for m in StockMovement.objects.filter(window)
    ] + [
        {
            "at": o.loaded_at,
            "id": f"o-{o.pk}",
            "code": o.code,
            "type": "out",
            "productName": o.item_name,
            "sku": o.item_code,
            "sourceOrOrder": o.customer_name,
            "quantityText": f"-{pieces(o)}",
            "quantityNum": o.quantity,
            "zone": "",
            "waybillNo": o.tiger_fiche_no,
            "status": LOADED,
            "syncedLogoTiger": o.tiger_entered_at is not None,
        }
        for o in Order.objects.filter(loaded)
    ]
    rows.sort(key=lambda row: row["at"], reverse=True)
    for row in rows:
        local = timezone.localtime(row.pop("at"))
        row["dateTime"], row["dateKey"] = local.strftime("%d.%m.%Y %H:%M"), local.date().isoformat()
    return rows


@extend_schema(tags=["App: Warehouse"], responses={200: OpenApiTypes.OBJECT})
class MovementsView(WarehouseView):
    """This month's movements, or one day with `?date=2026-12-25`."""

    @extend_schema(
        parameters=[OpenApiParameter(n, OpenApiTypes.STR) for n in ("type", "date", "search")]
    )
    def get(self, request):
        query = request.query_params
        month = movement_rows(start_of_month())
        today = timezone.localdate().isoformat()
        size = lambda rows, kind: money(sum(r["quantityNum"] for r in rows if r["type"] == kind))
        todays = [r for r in month if r["dateKey"] == today]
        synced = sum(r["syncedLogoTiger"] for r in month)
        rows = month
        try:
            day = date.fromisoformat(query.get("date") or "")
        except ValueError:
            day = None  # the app may send a readable label such as "17 Dekabr 2026"
        if day:
            start = timezone.make_aware(datetime.combine(day, datetime.min.time()))
            rows = movement_rows(start, start + timedelta(days=1))
        if search := (query.get("search") or "").strip().lower():
            rows = [
                r for r in rows
                if search in f"{r['productName']} {r['sku']} {r['code']} {r['waybillNo']}".lower()
            ]
        counts = {
            "all": len(rows),
            "inCount": sum(r["type"] == "in" for r in rows),
            "outCount": sum(r["type"] == "out" for r in rows),
            "pendingCount": sum(not r["syncedLogoTiger"] for r in rows),
        }
        kind = query.get("type")
        if kind in ("in", "out"):
            rows = [r for r in rows if r["type"] == kind]
        elif kind == "pending":
            rows = [r for r in rows if not r["syncedLogoTiger"]]
        return Response(
            {
                "kpi": {
                    "todayIn": size(todays, "in"),
                    "todayInWaybills": sum(r["type"] == "in" for r in todays),
                    "todayOut": size(todays, "out"),
                    "todayOutOrders": sum(r["type"] == "out" for r in todays),
                    "monthlyTotal": len(month),
                    "monthlyIn": size(month, "in"),
                    "monthlyOut": size(month, "out"),
                    "logoTigerPercent": round(100 * synced / len(month)) if month else 100,
                },
                "tabCounts": counts,
                "items": rows[:500],
            }
        )

    @extend_schema(request=MovementInput, responses={201: OpenApiTypes.OBJECT})
    def post(self, request):
        data = self.read(MovementInput)
        movement = record(
            request,
            is_inbound=data["type"] == "in",
            item_code=data.get("sku", ""),
            item_name=data["productName"],
            quantity=data["quantityText"],
            source=data.get("sourceOrOrder", ""),
            zone=data.get("zone", ""),
            waybill_no=data.get("waybillNo", ""),
        )
        return Response(
            {
                "success": True,
                "message": f"{movement.code} ýazyldy. Logo Tiger-a operator girizýär.",
            },
            status=status.HTTP_201_CREATED,
        )


@extend_schema(tags=["App: Warehouse"], responses={200: OpenApiTypes.OBJECT})
class TigerStatusView(WarehouseView):
    """Compares Tiger with the last inventory count: the only independent number there is."""

    def get(self, request):
        products = {p["code"]: p for p in get_products(limit=INVENTORY_LIMIT)}
        gone = gone_stock()
        count = InventoryCount.objects.first()
        rows = []
        for line in count.lines.all() if count else ():
            product = products.get(line.item_code)
            tiger = (product["stock"] if product else 0) - gone.get(line.item_code, 0)
            diff = float(line.physical_qty) - tiger
            rows.append(
                {
                    "sku": line.item_code,
                    "productName": line.item_name,
                    "logoTigerCode": line.item_code,
                    "warehouseQty": money(line.physical_qty),
                    "tigerQty": money(tiger),
                    "diff": money(diff),
                    "lastSync": short_time(line.counted_at),
                    "status": DIFFERENT if abs(diff) >= 0.005 else SAME,
                    "iconType": icon(line.item_name),
                }
            )
        bad = sum(row["status"] == DIFFERENT for row in rows)
        moves = movement_rows(start_of_month())
        inbound = [m for m in moves if m["type"] == "in"]
        outbound = [m for m in moves if m["type"] == "out"]
        entered = sum(m["syncedLogoTiger"] for m in moves)
        return Response(
            {
                "kpi": {
                    "tigerStockCount": round(sum(p["stock"] for p in products.values())),
                    "totalTypes": len(products),
                    "matchPercent": round(100 * (len(rows) - bad) / len(rows)) if rows else 0,
                    "discrepancyCount": bad,
                    "syncedWaybills": entered,
                    "lastSyncLabel": "Göni okalýar",
                },
                "tabCounts": {
                    "discrepancies": bad,
                    "matched": len(rows) - bad,
                    "inboundWaybills": len(inbound),
                    "outboundWaybills": len(outbound),
                },
                "autoSyncEnabled": False,
                "integration": {
                    "apiStatusText": "Birikdirildi (diňe okamak)",
                    "server": "Logo Tiger",
                    "warehouseCode": "",
                    "syncedSummary": f"{entered} / {len(moves)} hereket Logo Tiger-a girizildi",
                    "errorSummary": f"{bad} tapawut" if rows else "Inwentarizasiýa geçirilmedi",
                    "autoSyncText": "Operator el bilen girizýär",
                },
                "rows": rows,
                "inboundWaybills": inbound[:200],
                "outboundWaybills": outbound[:200],
                "logs": [],
            }
        )


@extend_schema(tags=["App: Warehouse"], responses={200: OpenApiTypes.OBJECT})
class TigerCheckView(WarehouseView):
    """"Sync" and "test connection": both only prove that Tiger answers."""

    write_access = ()

    @extend_schema(request=None)
    def post(self, request):
        latency = tiger_latency_ms()
        return Response(
            {
                "success": True,
                "latencyMs": latency,
                "message": f"Logo Tiger jogap berýär ({latency} ms). Galyndy göni okalýar, "
                "täze hereketleri operator girizýär.",
            }
        )


@extend_schema(tags=["App: Warehouse"], responses={200: OpenApiTypes.OBJECT})
class AuditView(WarehouseView):
    """The open inventory count, or the last finished one. Only counted products are listed."""

    def get(self, request):
        count = InventoryCount.objects.select_related("started_by").first()
        total = len(get_products(limit=INVENTORY_LIMIT))
        places = dict(ItemPlace.objects.values_list("item_code", "zone"))
        rows = []
        for line in count.lines.all() if count else ():
            diff = line.physical_qty - line.system_qty
            zone = places.get(line.item_code, "")
            rows.append(
                {
                    "sku": line.item_code,
                    "productName": line.item_name,
                    "zone": zone,
                    "zoneGroup": zone_group(zone),
                    "systemQty": money(line.system_qty),
                    "physicalQty": money(line.physical_qty),
                    "diff": money(diff),
                    "status": DIFFERENT if diff else "Gabat geldi",
                    "iconType": icon(line.item_name),
                }
            )
        groups = [row["zoneGroup"][:1] for row in rows]
        bad = sum(row["status"] == DIFFERENT for row in rows)
        finished = InventoryCount.objects.filter(finished_at__isnull=False).first()
        stamp = lambda value: timezone.localtime(value).strftime("%d.%m.%Y, %H:%M") if value else ""
        state = "Başlanmady" if not count else "Tamamlandy" if count.finished_at else "Dowam edýär"
        return Response(
            {
                "auditId": str(count.pk) if count else "0",
                "actNumber": f"#{count.code}" if count else "",
                "auditorName": display_name(count.started_by) if count else "",
                "startedAt": stamp(count.started_at) if count else "",
                "finishedAt": stamp(count.finished_at) if count else "",
                "auditDateLabel": stamp(count.started_at)[:10] if count else "",
                "kpi": {
                    "checkedCount": len(rows),
                    "totalCount": total,
                    "discrepancyCount": bad,
                    "statusLabel": state,
                    "lastAuditDate": stamp(finished.finished_at)[:10] if finished else "",
                },
                "tabCounts": {
                    "all": len(rows),
                    "zoneA": groups.count("A"),
                    "zoneB": groups.count("B"),
                    "zoneC": groups.count("C"),
                    "discrepancies": bad,
                },
                "rows": rows,
            }
        )


def open_count(staff) -> InventoryCount:
    """The running count; the first scan starts one."""
    count = InventoryCount.objects.filter(finished_at=None).first()
    if count is None:
        try:
            with transaction.atomic():
                count = InventoryCount.objects.create(started_by=staff)
        except IntegrityError:  # a colleague started it at the same moment
            count = InventoryCount.objects.get(finished_at=None)
    return count


@extend_schema(tags=["App: Warehouse"], responses={200: OpenApiTypes.OBJECT})
class AuditScanView(WarehouseView):
    @extend_schema(request=ScanInput)
    def post(self, request):
        data = self.read(ScanInput)
        wanted = data["skuOrBarcode"].strip()
        product = get_product(wanted)
        if product is None:
            matches = get_products(search=wanted, limit=2)
            if len(matches) > 1:
                raise serializers.ValidationError(
                    {"detail": f'"{wanted}" birnäçe haryda gabat gelýär. Doly kody giriziň.'}
                )
            product = matches[0] if matches else None
        if product is None:
            raise serializers.ValidationError({"detail": f'"{wanted}" boýunça haryt tapylmady.'})
        system = Decimal(str(product["stock"] - gone_stock().get(product["code"], 0)))
        line, _ = CountLine.objects.update_or_create(
            count=open_count(request.user),
            item_code=product["code"],
            defaults={
                "item_name": product["name"],
                "system_qty": system,
                "physical_qty": data["physicalQty"],
                "counted_by": request.user,
            },
        )
        diff = line.physical_qty - line.system_qty
        result = f"tapawut {'+' if diff > 0 else ''}{money(diff)}" if diff else "gabat geldi ✓"
        return Response(
            {"success": True, "message": f"{line.item_name}: {money(line.physical_qty)}, {result}"}
        )


@extend_schema(tags=["App: Warehouse"], responses={200: OpenApiTypes.OBJECT})
class AuditFinalizeView(WarehouseView):
    @extend_schema(request=FinalizeInput)
    @transaction.atomic
    def post(self, request, pk: int):
        data = self.read(FinalizeInput)
        if data["startNew"]:
            if InventoryCount.objects.filter(finished_at=None).exists():
                raise serializers.ValidationError({"detail": "Ilki dowam edýän barlagy tamamlaň."})
            count = open_count(request.user)
            return Response({"success": True, "message": f"Täze barlag #{count.code} başlandy"})
        count = get_object_or_404(InventoryCount.objects.select_for_update(), pk=pk)
        if count.finished_at:
            raise serializers.ValidationError({"detail": "Bu barlag eýýäm tamamlandy."})
        if not count.lines.exists():
            raise serializers.ValidationError({"detail": "Entek hiç haryt sanalmady."})
        count.finished_at = timezone.now()
        count.save(update_fields=["finished_at"])
        bad = sum(line.physical_qty != line.system_qty for line in count.lines.all())
        return Response(
            {
                "success": True,
                "message": f"#{count.code} tamamlandy, {bad} tapawut. "
                "Logo Tiger-daky galyndyny operator düzedýär.",
            }
        )
