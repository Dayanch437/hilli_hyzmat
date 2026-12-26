"""
Logistics panel: imports from the factory order to the landed cost, and the page where
Baslyk sets the retail prices. Logistics can see those prices but never set them.
"""

import re
from decimal import Decimal

from django.db import IntegrityError, transaction
from django.db.models import Q
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers, status
from rest_framework.exceptions import APIException
from rest_framework.response import Response

from api.v1.common.permissions import IsBaslyk
from crm.models import FinanceEntry
from logistics.files import BadFile, read_products
from logistics.models import (
    AllocationRule,
    ImportSettings,
    Shipment,
    ShipmentExpense,
    ShipmentLine,
    Stage,
    cents,
)
from tiger.services import get_product
from users.enums import Panel
from users.models import Staff

from .auth import PANEL_TITLES, display_name
from .chat import send_to_bosses
from .checks import tiger_latency_ms
from .common import AppView, PanelAccess, money, short_time
from .directives import create_directive
from .discounts import set_price
from .seller import start_of_month
from .stock import category_key

ICONS = {"sofas": "sofa", "bedroom": "bed", "kitchen": "table", "cabinets": "cabinet"}
MAX_FILE = 10 * 1024 * 1024
LISTED = 200
NO_LIST = "Haryt sanawy ýüklenmedi: bahany her haryda goýmak üçin sanaw gerek."
STATUS_KEYS = {
    Stage.PRODUCTION: "in_production",
    Stage.TRANSIT: "in_transit",
    Stage.CUSTOMS: "customs",
    Stage.WAREHOUSE: "warehouse",
}


class WrongStep(APIException):
    """The shipment is not at the point this action needs."""

    status_code = status.HTTP_409_CONFLICT
    default_code = "shipment_state"


def dollars(value) -> str:
    return "$" + f"{round(float(value)):,}".replace(",", " ")


def tmt(value) -> str:
    return f"{round(float(value)):,}".replace(",", " ") + " TMT"


def share(part, total) -> float:
    return round(100 * float(part) / float(total), 1) if total else 0


def shipments():
    return Shipment.objects.prefetch_related("lines__price_change", "expenses")


def by_id(batch_id: str):
    """The app may send IMP-2026-48, INV-TR-208 or either with a leading #."""
    text = batch_id.lstrip("#").strip()
    query = Q(invoice_no=text) if text else Q(pk=None)
    if match := re.fullmatch(r"IMP-\d{4}-(\d{1,9})", text):
        query |= Q(pk=int(match[1]))
    return query


def find(batch_id: str) -> Shipment:
    return get_object_or_404(shipments(), by_id(batch_id))


def find_for_change(batch_id: str, counting=False) -> Shipment:
    """Locked until the request ends. `counting` also refuses once the count is final."""
    shipment = get_object_or_404(Shipment.objects.select_for_update(), by_id(batch_id))
    if counting and shipment.finalized_at:
        raise WrongStep(f"{shipment.number} swerkasy eýýäm tassyklandy.")
    return shipment


def choose(batch_id: str, preferred, fallback) -> Shipment | None:
    """The app opens these pages with a sample id, so an unknown one shows a real shipment."""
    return fallback.filter(by_id(batch_id)).first() or preferred.first() or fallback.first()


class LogisticsView(AppView):
    permission_classes = (PanelAccess,)
    panel = Panel.LOGISTIKACY


# ---------------------------------------------------------------- payloads


def valuation_state(s: Shipment) -> tuple[str, str]:
    if s.approved_at:
        return "approved", f"Tassyklanan ✓ ({display_name(s.approved_by)})"
    if s.submitted_at:
        return "submitted_to_boss", "Başlyga ugradyldy ✓"
    if s.finalized_at:
        return "awaiting_boss", "Başlyga ibermeli"
    if s.differences:
        return "blocked_shortage", "Tapawut akty garaşýar" if not s.act_made_at else "Tapawut barlagda"
    if s.is_counted:
        return "awaiting_boss", "Swerkany tassyklamaly"
    return "in_transit", s.get_stage_display()


def batch_status(s: Shipment) -> str:
    if s.approved_at:
        return "Bahalandyryldy ✓"
    if s.finalized_at:
        return "Bahalandyrma"
    if s.differences:
        return "Tapawut bar"
    return "Gümrükde" if s.stage >= Stage.CUSTOMS else "Ýolda"


def difference_label(s: Shipment) -> str:
    if not s.is_counted:
        return "Ýolda" if s.stage < Stage.WAREHOUSE else "Sanalmady"
    if not s.differences:
        return "Deň (0)"
    total = s.actual_qty - s.invoice_qty
    if total == 0:
        return f"{len(s.differences)} haryt gabat gelmeýär"
    return f"{total} kem" if total < 0 else f"+{total} artyk"


def batch_payload(s: Shipment) -> dict:
    state, label = valuation_state(s)
    counted = s.is_counted
    return {
        "id": s.code,
        "shipmentCode": f"#{s.code}",
        "invoiceNo": f"#{s.number}",
        "containerNo": s.container_no,
        "country": s.country,
        "factoryName": s.supplier,
        "transportMode": "Deňiz" if "Deňiz" in s.transport else "TIR",
        "invoiceQty": s.invoice_qty,
        "actualLoadedQty": s.actual_qty,
        "reconciliationKind": "pending" if not counted
        else "shortage" if s.differences else "match",
        "reconciliationLabel": difference_label(s),
        "shortageDiffQty": s.actual_qty - s.invoice_qty if counted else 0,
        "shortageDiffUsd": money(s.diff_usd) if counted else 0,
        "status": batch_status(s),
        "invoiceTotalUsd": money(s.invoice_usd),
        "customsLogisticsUsd": money(s.costs_usd),
        "landedTotalUsd": money(s.landed_usd),
        "valuationStatusLabel": label,
        "valuationState": state,
        "inTransit": s.stage in (Stage.TRANSIT, Stage.CUSTOMS) and not s.finalized_at,
        "pendingReconciliation": needs_count(s),
        "inValuation": bool(s.finalized_at and not s.approved_at),
        "warehouseNotified": s.warehouse_told_at is not None,
        "shortageActGenerated": s.act_made_at is not None,
    }


def needs_count(s: Shipment) -> bool:
    return not s.finalized_at and (s.is_counted or s.stage >= Stage.CUSTOMS)


def done(message: str, shipment: Shipment, code=status.HTTP_200_OK) -> Response:
    fresh = shipments().get(pk=shipment.pk)
    return Response(
        {"success": True, "message": message, "batch": batch_payload(fresh)}, status=code
    )


def order_payload(s: Shipment) -> dict:
    return {
        "id": s.code,
        "orderCode": f"#{s.code}",
        "supplierName": s.supplier,
        "supplierCityCountry": s.country,
        "country": s.country,
        "transportLabel": s.transport,
        "qty": s.invoice_qty,
        "totalUsd": money(s.invoice_usd),
        "paidPercent": 0,  # payments to factories are not recorded in the app
        "customsUsd": money(s.costs_usd),
        "customsPoint": "",
        "etaShort": s.eta,
        "etaFull": s.eta,
        "containerDriver": s.container_no,
        "invoiceNo": f"#{s.invoice_no}" if s.invoice_no else "",
        "statusKey": STATUS_KEYS[s.stage],
        "statusLabel": s.get_stage_display(),
        "stage": s.stage,
        "supplierPhone": "",
        "supplierContactName": "",
    }


def countries_text(rows: list[Shipment]) -> str:
    counts: dict[str, int] = {}
    for row in rows:
        counts[row.country] = counts.get(row.country, 0) + 1
    return ", ".join(f"{name} ({count})" for name, count in counts.items())


# ---------------------------------------------------------------- dashboard and orders


@extend_schema(tags=["App: Logistics"], responses={200: OpenApiTypes.OBJECT})
class DashboardView(LogisticsView):
    def get(self, request):
        rows = list(shipments()[:LISTED])
        moving = [s for s in rows if s.stage in (Stage.TRANSIT, Stage.CUSTOMS) and not s.finalized_at]
        waiting = [s for s in rows if s.finalized_at and not s.approved_at]
        received = [s for s in rows if s.received_at and s.received_at >= start_of_month()]
        return Response(
            {
                "kpi": {
                    "inTransitContainers": len(moving),
                    "inTransitSub": countries_text(moving),
                    "pendingReconciliationCount": sum(needs_count(s) for s in rows),
                    "pendingReconciliationSub": "Hakyky ýüklenen sanaw bilen barlag",
                    "bossValuationCount": len(waiting),
                    "bossValuationSub": ", ".join(f"#{s.number}" for s in waiting[:3]),
                    "receivedThisMonthCount": len(received),
                    "receivedThisMonthSub": f"{sum(s.actual_qty or s.invoice_qty for s in received)}"
                    " toplum",
                    "pendingInvoicesBadgeCount": sum(
                        not s.is_counted and s.stage >= Stage.TRANSIT for s in rows
                    ),
                },
                "batches": [batch_payload(s) for s in rows],
            }
        )


def money_usd(**extra):
    return serializers.DecimalField(
        max_digits=14, decimal_places=2, min_value=Decimal(0), **extra
    )


def quantity():
    return serializers.IntegerField(min_value=1, max_value=1_000_000)


class BatchInput(serializers.Serializer):
    invoiceNo = serializers.CharField(max_length=64)
    containerNo = serializers.CharField(max_length=100, allow_blank=True, default="")
    country = serializers.CharField(max_length=100)
    factoryName = serializers.CharField(max_length=255)
    transportMode = serializers.ChoiceField(choices=("TIR", "Deňiz"), default="TIR")
    invoiceQty = quantity()
    invoiceTotalUsd = money_usd()
    customsLogisticsUsd = money_usd(default=Decimal(0))
    # Gives the invoice to an order made earlier instead of adding a second shipment
    orderId = serializers.CharField(max_length=64, required=False, allow_blank=True)

    def validate_invoiceNo(self, value):
        number = value.lstrip("#").strip()
        if not number:
            raise serializers.ValidationError("Invoice belgisini ýazyň.")
        if number.upper().startswith("IMP-"):
            raise serializers.ValidationError("IMP- bilen başlaýan belgi sargytlar üçin.")
        if Shipment.objects.filter(invoice_no=number).exists():
            raise serializers.ValidationError(f"{number} eýýäm bar.")
        return number


@extend_schema(tags=["App: Logistics"], responses={201: OpenApiTypes.OBJECT})
class BatchView(LogisticsView):
    """`customsLogisticsUsd` is a plan; the first real expense replaces it."""

    @extend_schema(request=BatchInput)
    @transaction.atomic
    def post(self, request):
        data = self.read(BatchInput)
        if data.get("orderId"):
            shipment = find_for_change(data["orderId"], counting=True)
            if shipment.invoice_no:
                raise WrongStep(f"{shipment.code} sargydynyň invoice belgisi bar.")
        else:
            shipment = Shipment(created_by=request.user)
        shipment.supplier = data["factoryName"]
        shipment.country = data["country"]
        shipment.transport = data["transportMode"]
        shipment.invoice_no = data["invoiceNo"]
        shipment.container_no = data["containerNo"]
        shipment.declared_qty = data["invoiceQty"]
        shipment.declared_usd = data["invoiceTotalUsd"]
        shipment.planned_costs_usd = data["customsLogisticsUsd"]
        shipment.stage = max(shipment.stage, Stage.TRANSIT)
        shipment.updated_by = request.user
        try:
            with transaction.atomic():
                shipment.save()
        except IntegrityError:  # the same invoice arrived twice at the same moment
            raise serializers.ValidationError({"invoiceNo": f"{shipment.invoice_no} eýýäm bar."})
        return done(f"#{shipment.number} import ýüki goşuldy", shipment, status.HTTP_201_CREATED)


class OrderInput(serializers.Serializer):
    supplierName = serializers.CharField(max_length=255)
    country = serializers.CharField(max_length=100)
    qty = quantity()
    transportType = serializers.CharField(max_length=50, default="TIR")
    totalUsd = money_usd(default=Decimal(0))
    etaShort = serializers.CharField(max_length=50, required=False, allow_blank=True)


@extend_schema(tags=["App: Logistics"], responses={200: OpenApiTypes.OBJECT})
class OrdersView(LogisticsView):
    @extend_schema(
        parameters=[OpenApiParameter(n, OpenApiTypes.STR) for n in ("status", "country")]
    )
    def get(self, request):
        rows = list(shipments()[:LISTED])
        at = lambda stage: [s for s in rows if s.stage == stage]
        making, moving = at(Stage.PRODUCTION), at(Stage.TRANSIT)
        sea = sum("Deňiz" in s.transport for s in moving)
        active = [s for s in rows if s.stage < Stage.WAREHOUSE]
        shown, query = rows, request.query_params
        if (wanted := query.get("status")) and wanted != "all":
            shown = [s for s in shown if STATUS_KEYS[s.stage] == wanted]
        if (country := query.get("country")) and country != "all":
            shown = [s for s in shown if s.country == country]
        return Response(
            {
                "kpi": {
                    "activeOrdersCount": len(active),
                    "activeOrdersSub": countries_text(active),
                    "inProductionCount": len(making),
                    "inProductionSub": f"{sum(s.invoice_qty for s in making)} toplum",
                    "inTransitContainers": len(moving),
                    "inTransitSub": f"TIR ({len(moving) - sea}), Deňiz ({sea})",
                    "totalOrdersValueUsd": money(sum(s.invoice_usd for s in active)),
                    "totalOrdersValueSub": "Entek gelmedik sargytlar",
                },
                "countries": sorted({s.country for s in rows}),
                "counts": {
                    "all": len(rows),
                    "inProduction": len(making),
                    "inTransit": len(moving),
                    "customs": len(at(Stage.CUSTOMS)),
                },
                "items": [order_payload(s) for s in shown],
            }
        )

    @extend_schema(request=OrderInput, responses={201: OpenApiTypes.OBJECT})
    def post(self, request):
        data = self.read(OrderInput)
        shipment = Shipment.objects.create(
            supplier=data["supplierName"],
            country=data["country"],
            declared_qty=data["qty"],
            declared_usd=data["totalUsd"],
            transport=data["transportType"],
            eta=data.get("etaShort", ""),
            created_by=request.user,
            updated_by=request.user,
        )
        return Response(
            {
                "success": True,
                "message": f"#{shipment.code} sargydy döredildi ({shipment.supplier})",
                "order": order_payload(shipment),
            },
            status=status.HTTP_201_CREATED,
        )


class StageInput(serializers.Serializer):
    stage = serializers.ChoiceField(choices=Stage.values)


@extend_schema(tags=["App: Logistics"], responses={200: OpenApiTypes.OBJECT})
class StageView(LogisticsView):
    @extend_schema(request=StageInput)
    @transaction.atomic
    def patch(self, request, pk: str):
        shipment = find_for_change(pk)
        stage = self.read(StageInput)["stage"]
        if stage == Stage.WAREHOUSE:
            shipment.received_at = shipment.received_at or timezone.now()
        else:
            shipment.received_at = None
        shipment.stage = stage
        shipment.updated_by = request.user
        shipment.save(update_fields=["stage", "received_at", "updated_by", "updated_at"])
        return Response(
            {
                "success": True,
                "message": f"#{shipment.code}: {shipment.get_stage_display()}",
                "order": order_payload(find(shipment.code)),
            }
        )


# ---------------------------------------------------------------- invoices and packing lists


def file_size(file) -> str:
    try:
        size = file.size if file else 0
    except OSError:  # the database knows a file the disk has lost
        size = 0
    if not size:
        return ""
    return f"{size / 1024 / 1024:.1f} MB" if size >= 1024 * 1024 else f"{max(1, size // 1024)} KB"


def document_status(s: Shipment) -> tuple[str, str]:
    if s.approved_at:
        return "approved", "Bahalandyryldy ✓"
    if not s.is_counted:
        return "pending_upload", "Ýüklenmeli"
    if s.differences:
        return "mismatch", f"Tapawut ({s.actual_qty - s.invoice_qty:+d})"
    return "ready", "✓ Taýýar"


def document_payload(s: Shipment) -> dict:
    key, label = document_status(s)
    pieces = lambda row: row.invoice_qty if row.actual_qty is None else row.actual_qty
    return {
        "id": s.code,
        "invoiceNo": f"#{s.number}",
        "date": timezone.localtime(s.created_at).strftime("%d.%m.%Y"),
        "supplierName": s.supplier,
        "country": s.country,
        "containerNo": s.container_no,
        "invoiceQty": s.invoice_qty,
        "packingListQty": s.actual_qty,
        "packingListState": "pending" if not s.is_counted
        else "mismatch" if s.differences else "match",
        "totalUsd": money(s.invoice_usd),
        "weightKg": money(sum(pieces(r) * r.weight_kg for r in s.rows)),
        "volumeM3": money(sum(pieces(r) * r.volume_m3 for r in s.rows)),
        "statusKey": key,
        "statusLabel": label,
        "invoicePdfName": s.invoice_name,
        "invoicePdfSize": file_size(s.invoice_file),
        "packingListFileName": s.packing_name or None,
        "packingListFileSize": file_size(s.packing_file) or None,
        "invoiceUrl": file_url(s, "invoice") if s.invoice_file else None,
        "packingListUrl": file_url(s, "packing-list") if s.packing_file else None,
        "parsedLineItems": [
            {
                "sku": r.sku,
                "productName": r.name,
                "invoiceQty": r.invoice_qty,
                "packingListQty": r.actual_qty or 0,
                "unitPriceUsd": money(r.unit_price_usd),
            }
            for r in s.rows
            if not r.is_total
        ],
    }


def file_url(s: Shipment, kind: str) -> str:
    return f"/logistics/batches/{s.code}/files/{kind}"


@extend_schema(tags=["App: Logistics"], responses={200: OpenApiTypes.OBJECT})
class InvoicesView(LogisticsView):
    @extend_schema(
        parameters=[OpenApiParameter(n, OpenApiTypes.STR) for n in ("status", "supplier")]
    )
    def get(self, request):
        rows = list(shipments().exclude(stage=Stage.PRODUCTION, invoice_no="")[:LISTED])
        keys = {s.pk: document_status(s)[0] for s in rows}
        group = lambda *wanted: [s for s in rows if keys[s.pk] in wanted]
        tabs = {
            "ready": group("ready", "pending_upload"),
            "mismatch": group("mismatch"),
            "approved": group("approved"),
        }
        counted = [s for s in rows if s.is_counted]
        active = [s for s in rows if not s.approved_at]
        shown = tabs.get(request.query_params.get("status"), rows)
        if (supplier := request.query_params.get("supplier")) and supplier != "all":
            shown = [s for s in shown if s.supplier == supplier]
        return Response(
            {
                "kpi": {
                    "activeInvoicesCount": len(active),
                    "activeInvoicesSub": f"{len(tabs['ready'])} sany swerka garaşýar",
                    "packingListUploaded": len(counted),
                    "packingListTotal": len(rows),
                    "packingListSub": f"{len(rows) - len(counted)} sany garaşylýar",
                    "totalInvoiceValueUsd": money(sum(s.invoice_usd for s in active)),
                    "totalInvoiceValueSub": f"{sum(s.invoice_qty for s in active)} toplum",
                    "matchedCount": sum(not s.differences for s in counted),
                    "matchedSub": f"{len(tabs['mismatch'])} tapawut bar",
                },
                "suppliers": sorted({s.supplier for s in rows}),
                "counts": {
                    "all": len(rows),
                    "readyForReconciliation": len(tabs["ready"]),
                    "mismatch": len(tabs["mismatch"]),
                    "approved": len(tabs["approved"]),
                },
                "items": [document_payload(s) for s in shown],
            }
        )


class ParsedLineInput(serializers.Serializer):
    sku = serializers.CharField(max_length=64)
    productName = serializers.CharField(max_length=255, allow_blank=True, default="")
    invoiceQty = serializers.IntegerField(min_value=0, max_value=1_000_000)
    packingListQty = serializers.IntegerField(min_value=0, max_value=1_000_000)
    unitPriceUsd = money_usd()


class UploadInput(serializers.Serializer):
    batchId = serializers.CharField(max_length=64)
    invoiceFileName = serializers.CharField(max_length=255, required=False, allow_blank=True)
    packingListFileName = serializers.CharField(max_length=255, required=False, allow_blank=True)
    actualLoadedQty = serializers.IntegerField(
        min_value=0, max_value=1_000_000, required=False, allow_null=True
    )
    parsedLineItems = ParsedLineInput(many=True, required=False, max_length=2000)
    invoice = serializers.FileField(required=False)
    packingList = serializers.FileField(required=False)
    # The names the app uses for the same two files
    invoiceFile = serializers.FileField(required=False)
    packingListFile = serializers.FileField(required=False)

    def validate(self, data):
        for ours, theirs in (("invoice", "invoiceFile"), ("packingList", "packingListFile")):
            if data.get(theirs):
                data[ours] = data[theirs]
        for field in ("invoice", "packingList"):
            if data.get(field) and data[field].size > MAX_FILE:
                raise serializers.ValidationError({field: "Faýl iň köp 10 MB bolmaly."})
        if (pdf := data.get("invoice")) and pdf.read(5) != b"%PDF-":
            raise serializers.ValidationError({"invoice": "Diňe PDF faýly."})
        if pdf:
            pdf.seek(0)
        lines = data.get("parsedLineItems") or []
        if len({line["sku"] for line in lines}) != len(lines):
            raise serializers.ValidationError({"parsedLineItems": "Bir kod iki gezek gelýär."})
        return data


def replace_products(shipment: Shipment, products: list[dict]) -> None:
    shipment.lines.all().delete()
    ShipmentLine.objects.bulk_create(
        ShipmentLine(shipment=shipment, **{"name": p["sku"], **p}) for p in products
    )


def count_products(shipment: Shipment, products: list[dict]) -> None:
    """A packing list without prices: only what was loaded. A product not on it is missing."""
    loaded = {p["sku"]: p for p in products}
    for line in shipment.lines.all():
        line.actual_qty = loaded.pop(line.sku, {}).get("actual_qty", 0)
        line.resolution, line.is_confirmed = "", False
        line.save(update_fields=["actual_qty", "resolution", "is_confirmed"])
    ShipmentLine.objects.bulk_create(
        ShipmentLine(
            shipment=shipment, sku=sku, name=p.get("name") or sku, actual_qty=p.get("actual_qty", 0)
        )
        for sku, p in loaded.items()
    )


@extend_schema(tags=["App: Logistics"], responses={200: OpenApiTypes.OBJECT})
class UploadView(LogisticsView):
    """
    JSON with file names, or `multipart/form-data` with the real files `invoice` (PDF) and
    `packingList` (XLSX, CSV). Columns: sku, name, invoice_qty, packing_qty, price_usd and,
    for sharing costs by weight or volume, weight_kg and volume_m3 of one piece.
    """

    @extend_schema(request=UploadInput)
    @transaction.atomic
    def post(self, request):
        data = self.read(UploadInput)
        shipment = find_for_change(data["batchId"], counting=True)
        if pdf := data.get("invoice"):
            shipment.invoice_file, shipment.invoice_name = pdf, pdf.name[:255]
        elif data.get("invoiceFileName"):
            shipment.invoice_name = data["invoiceFileName"]
        if sheet := data.get("packingList"):
            self.read_sheet(shipment, sheet)
        elif data.get("packingListFileName"):
            shipment.packing_name = data["packingListFileName"]

        if lines := data.get("parsedLineItems"):
            replace_products(
                shipment,
                [
                    {
                        "sku": line["sku"],
                        "name": line["productName"] or line["sku"],
                        "invoice_qty": line["invoiceQty"],
                        "actual_qty": line["packingListQty"],
                        "unit_price_usd": line["unitPriceUsd"],
                    }
                    for line in lines
                ],
            )
        elif not sheet and data.get("actualLoadedQty") is not None:
            self.count_total(shipment, data["actualLoadedQty"])
        shipment.act_made_at = None  # the act described the previous count
        shipment.updated_by = request.user
        shipment.save()
        fresh = shipments().get(pk=shipment.pk)
        message = f"#{shipment.number}: resminamalar ýatda saklandy"
        if fresh.is_counted:
            message += f", {difference_label(fresh)}"
        return done(message, shipment)

    @staticmethod
    def read_sheet(shipment: Shipment, sheet) -> None:
        try:
            products = read_products(sheet.name, sheet.read())
        except BadFile as error:
            raise serializers.ValidationError({"packingList": str(error)})
        sheet.seek(0)
        shipment.packing_file, shipment.packing_name = sheet, sheet.name[:255]
        if any("invoice_qty" in p for p in products):
            replace_products(shipment, [{"invoice_qty": 0, **p} for p in products])
        elif shipment.lines.filter(is_total=False).exists():
            count_products(shipment, products)
        else:
            raise serializers.ValidationError(
                {"packingList": "Ilki invoice_qty we price_usd sütünli sanawy ýükläň."}
            )

    @staticmethod
    def count_total(shipment: Shipment, loaded: int) -> None:
        """Without a product list the container is one line, until a list replaces it."""
        if shipment.lines.filter(is_total=False).exists():
            total = sum(line.actual_qty or 0 for line in shipment.lines.all())
            if total == loaded:
                return
            raise serializers.ValidationError(
                {"actualLoadedQty": "Haryt sanawy bar: sany her haryt boýunça üýtgediň."}
            )
        quantity = shipment.declared_qty
        ShipmentLine.objects.update_or_create(
            shipment=shipment,
            is_total=True,
            defaults={
                "sku": shipment.code,
                "name": "Ähli ýük (haryt sanawy ýok)",
                "invoice_qty": quantity,
                "actual_qty": loaded,
                "unit_price_usd": cents(shipment.declared_usd / quantity) if quantity else 0,
                "resolution": "",
                "is_confirmed": False,
            },
        )


class BatchFileView(LogisticsView):
    @extend_schema(tags=["App: Logistics"], responses={200: OpenApiTypes.BINARY})
    def get(self, request, pk: str, kind: str):
        shipment = find(pk)
        file, name = {
            "invoice": (shipment.invoice_file, shipment.invoice_name),
            "packing-list": (shipment.packing_file, shipment.packing_name),
        }.get(kind, (None, ""))
        if not file:
            raise Http404
        try:
            response = FileResponse(file.open("rb"), as_attachment=True, filename=name)
        except FileNotFoundError:
            raise Http404
        response["Cache-Control"] = "private, no-store"
        response["X-Content-Type-Options"] = "nosniff"
        return response


# ---------------------------------------------------------------- reconciliation


def summary_payload(s: Shipment) -> dict:
    counted = s.is_counted
    return {
        "id": s.code,
        "label": f"#{s.number} ({s.supplier})",
        "invoiceNo": f"#{s.number}",
        "country": s.country,
        "supplierName": s.supplier,
        "containerNo": s.container_no,
        "invoiceQtyTotal": s.invoice_qty,
        "actualLoadedQtyTotal": s.actual_qty or 0,
        "diffQtyTotal": s.actual_qty - s.invoice_qty if counted else 0,
        "diffUsdTotal": money(s.diff_usd) if counted else 0,
        "invoiceTotalUsd": money(s.invoice_usd),
        "statusLabel": "Swerka tassyklandy ✓" if s.finalized_at
        else "Sanalmady" if not counted
        else "Tapawut bar" if s.differences else "Gabat geldi",
    }


def picture(line: ShipmentLine) -> str:
    return ICONS[category_key({"category": "", "name": line.name})]


def line_payload(line: ShipmentLine) -> dict:
    counted, diff = line.actual_qty is not None, line.diff_qty
    note = "Sanalmady" if not counted else "Gabat geldi" if not diff else f"{abs(diff)} sany " + (
        "ýok" if diff < 0 else "artyk"
    )
    return {
        "sku": line.sku,
        "name": line.name,
        "shortTitle": line.name[:40],
        "categoryIcon": picture(line),
        "invoiceQty": line.invoice_qty,
        "actualLoadedQty": line.actual_qty or 0,
        "diffQty": diff,
        "unitPriceUsd": money(line.unit_price_usd),
        "totalUsd": money(line.invoice_qty * line.unit_price_usd),
        "diffUsd": money(diff * line.unit_price_usd),
        "actualNote": note,
        "auditNote": "",
        "resolution": line.resolution,
        "actConfirmed": line.is_confirmed or (counted and not diff),
    }


EMPTY_SUMMARY = {
    **dict.fromkeys(
        ("id", "label", "invoiceNo", "country", "supplierName", "containerNo", "statusLabel"), ""
    ),
    **dict.fromkeys(
        ("invoiceQtyTotal", "actualLoadedQtyTotal", "diffQtyTotal", "diffUsdTotal",
         "invoiceTotalUsd"), 0,
    ),
}


@extend_schema(tags=["App: Logistics"], responses={200: OpenApiTypes.OBJECT})
class ReconciliationView(LogisticsView):
    """An unknown id answers with the shipment that needs counting next."""

    def get(self, request, pk: str):
        rows = shipments()
        shipment = choose(pk, rows.filter(finalized_at=None, lines__isnull=False), rows)
        available = [summary_payload(s) for s in rows[:LISTED]]
        if shipment is None:
            return Response(
                {"batch": EMPTY_SUMMARY, "availableBatches": [], "items": [],
                 "useActualQtyBase": True, "discrepancyActGenerated": False, "finalized": False}
            )
        return Response(
            {
                "batch": summary_payload(shipment),
                "availableBatches": available,
                "items": [line_payload(line) for line in shipment.rows],
                "useActualQtyBase": shipment.use_actual_qty,
                "discrepancyActGenerated": shipment.act_made_at is not None,
                "finalized": shipment.finalized_at is not None,
            }
        )


class LineInput(serializers.Serializer):
    resolution = serializers.CharField(max_length=255, allow_blank=True, default="")
    actualLoadedQty = serializers.IntegerField(min_value=0, max_value=1_000_000, required=False)
    actConfirmed = serializers.BooleanField(default=True)


@extend_schema(tags=["App: Logistics"], responses={200: OpenApiTypes.OBJECT})
class ReconciliationItemView(LogisticsView):
    @extend_schema(request=LineInput)
    @transaction.atomic
    def patch(self, request, pk: str, sku: str):
        data = self.read(LineInput)
        shipment = find_for_change(pk, counting=True)
        line = get_object_or_404(shipment.lines, sku=sku)
        loaded = data.get("actualLoadedQty")
        if loaded is not None and loaded != line.actual_qty:
            line.actual_qty = loaded
            Shipment.objects.filter(pk=shipment.pk).update(act_made_at=None)
        if line.actual_qty is None:
            raise WrongStep("Ilki hakyky sany giriziň.")
        line.resolution = data["resolution"]
        line.is_confirmed = data["actConfirmed"]
        line.save(update_fields=["actual_qty", "resolution", "is_confirmed"])
        return Response(
            {"success": True, "message": f"{line.name}: {line.resolution or 'ýatda saklandy'}"}
        )


@extend_schema(tags=["App: Logistics"], responses={200: OpenApiTypes.OBJECT})
class DiscrepancyActView(LogisticsView):
    """Records that the act was made. No PDF exists yet, so `actFileName` is empty."""

    @extend_schema(request=None)
    @transaction.atomic
    def post(self, request, pk: str):
        shipment = find_for_change(pk, counting=True)
        if not shipment.differences:
            raise WrongStep("Tapawut ýok, akt gerek däl.")
        shipment.act_made_at = timezone.now()
        shipment.save(update_fields=["act_made_at", "updated_at"])
        lines = ", ".join(f"{line.name} ({line.diff_qty:+d})" for line in shipment.differences[:5])
        return Response(
            {
                "success": True,
                "actFileName": "",
                "message": f"#{shipment.number} tapawut akty hasaba alyndy: {lines}. "
                f"Jemi {money(shipment.diff_usd)} USD",
            }
        )


class ReconciliationFinalizeInput(serializers.Serializer):
    useActualQtyBase = serializers.BooleanField(default=True)


@extend_schema(tags=["App: Logistics"], responses={200: OpenApiTypes.OBJECT})
class FinalizeView(LogisticsView):
    @extend_schema(request=ReconciliationFinalizeInput)
    @transaction.atomic
    def post(self, request, pk: str):
        actual = self.read(ReconciliationFinalizeInput)["useActualQtyBase"]
        shipment = find_for_change(pk, counting=True)
        if not shipment.is_counted:
            raise WrongStep("Ähli harydyň hakyky sany girizilmedi.")
        if shipment.differences:
            if shipment.act_made_at is None:
                raise WrongStep("Ilki tapawut aktyny dörediň.")
            if open_lines := [r.name for r in shipment.differences if not r.is_confirmed]:
                raise WrongStep(f"Tapawut tassyklanmady: {', '.join(open_lines[:3])}")
        if actual and not shipment.actual_qty:
            raise WrongStep("Hiç haryt gelmedi: öz bahasyny hasaplap bolmaýar.")
        shipment.use_actual_qty = actual
        shipment.finalized_at = timezone.now()
        shipment.updated_by = request.user
        shipment.save()
        pieces = shipment.actual_qty if actual else shipment.invoice_qty
        return Response(
            {
                "success": True,
                "message": f"#{shipment.number} swerkasy tassyklandy ({pieces} toplum). "
                "Indi Başlyga iberiň.",
            }
        )


# ---------------------------------------------------------------- landed cost


def valuation_items(s: Shipment, current: ImportSettings) -> list[dict]:
    costs, rate = s.costs_per_piece(current), s.rate(current)
    items = []
    for line in s.rows:
        if not (pieces := s.base_qty(line)):
            continue
        extra = costs.get(line.pk, Decimal(0))
        approved = s.approved_at is not None
        change = line.price_change
        items.append(
            {
                "sku": line.sku,
                "name": line.name,
                "categoryIcon": picture(line),
                "qty": pieces,
                "invoiceUnitUsd": money(line.unit_price_usd),
                "customsUnitUsd": money(extra),
                "landedUnitTmt": money((line.unit_price_usd + extra) * rate),
                "bossPriceTmt": money(line.retail_price) if line.retail_price else None,
                "statusKey": "approved" if approved else "pending_boss",
                "statusLabel": "✓ Tassyklanan" if approved
                else "Başlykda" if s.submitted_at else "Iberilmedi",
                "syncedToLogoTiger": approved
                and (change is None or change.tiger_entered_at is not None),
            }
        )
    return items


def base_pieces(s: Shipment) -> int:
    return sum(s.base_qty(line) for line in s.rows) or s.declared_qty


def valuation_summary(s: Shipment, current: ImportSettings) -> dict:
    rate, landed, pieces = s.rate(current), s.landed_usd, base_pieces(s)
    unit = landed / pieces if pieces else Decimal(0)
    return {
        "id": s.code,
        "dropdownLabel": f"#{s.number} ({pieces} toplum)",
        "invoiceNo": f"#{s.number}",
        "supplierName": s.supplier,
        "reconciliationSummary": f"{s.supplier} • {s.actual_qty}/{s.invoice_qty}"
        if s.is_counted else f"{s.supplier} • sanalmady",
        "invoiceTotalUsd": money(s.goods_usd),
        "customsTotalUsd": money(s.costs_usd),
        "customsPercentLabel": f"+{share(s.costs_usd, s.goods_usd)}% goşmaça",
        "landedTotalUsd": money(landed),
        "landedTotalTmt": money(landed * rate),
        "avgUnitLandedUsd": money(unit),
        "avgUnitLandedTmt": money(unit * rate),
        "exchangeRateTmt": float(rate),
        "responsibleName": display_name(s.approved_by) if s.approved_by else "Başlyk",
        "statusLabel": valuation_state(s)[1],
        "submittedToBoss": s.submitted_at is not None,
        "bossNoteDefault": s.note,
    }


EMPTY_VALUATION = {
    **dict.fromkeys(
        ("id", "dropdownLabel", "invoiceNo", "supplierName", "reconciliationSummary",
         "customsPercentLabel", "responsibleName", "statusLabel", "bossNoteDefault"), "",
    ),
    **dict.fromkeys(
        ("invoiceTotalUsd", "customsTotalUsd", "landedTotalUsd", "landedTotalTmt",
         "avgUnitLandedUsd", "avgUnitLandedTmt", "exchangeRateTmt"), 0,
    ),
    "submittedToBoss": False,
}


@extend_schema(tags=["App: Logistics"], responses={200: OpenApiTypes.OBJECT})
class ValuationView(LogisticsView):
    def get(self, request, pk: str):
        current, rows = ImportSettings.current(), shipments()
        final = rows.exclude(finalized_at=None)
        shipment = choose(pk, final.filter(approved_at=None), final)
        waiting = list(final.filter(approved_at=None)[:LISTED])
        approved = final.filter(approved_at__gte=start_of_month()).count()
        batch = valuation_summary(shipment, current) if shipment else EMPTY_VALUATION
        return Response(
            {
                "kpi": {
                    "pendingBatchesCount": len(waiting),
                    "pendingBatchesSub": ", ".join(f"#{s.number}" for s in waiting[:3]),
                    "selectedLandedUsd": batch["landedTotalUsd"],
                    "selectedLandedSub": f"Invoice {dollars(batch['invoiceTotalUsd'])} + "
                    f"Çykdajy {dollars(batch['customsTotalUsd'])}",
                    "bossApprovedCount": approved,
                    "bossApprovedSub": "Şu aý",
                    "avgUnitUsd": batch["avgUnitLandedUsd"],
                    "avgUnitSub": f"{tmt(batch['avgUnitLandedTmt'])} • "
                    f"1 USD = {batch['exchangeRateTmt']:.2f} TMT",
                },
                "batch": batch,
                "availableBatches": [
                    {"id": s.code, "dropdownLabel": f"#{s.number} ({base_pieces(s)} toplum)"}
                    for s in final[:LISTED]
                ],
                "items": valuation_items(shipment, current) if shipment else [],
            }
        )


class ValuationNoteInput(serializers.Serializer):
    note = serializers.CharField(max_length=4000, allow_blank=True, default="")


@extend_schema(tags=["App: Logistics"], responses={200: OpenApiTypes.OBJECT})
class SubmitView(LogisticsView):
    """Both of the app's "send to Baslyk" buttons."""

    @extend_schema(request=ValuationNoteInput)
    @transaction.atomic
    def post(self, request, pk: str):
        note = self.read(ValuationNoteInput)["note"].strip()
        shipment = find_for_change(pk)
        if shipment.approved_at:
            raise WrongStep(f"#{shipment.number} bahalary eýýäm tassyklandy.")
        if not shipment.finalized_at:
            raise WrongStep("Ilki swerkany tassyklaň.")
        if shipment.submitted_at:
            raise WrongStep(f"#{shipment.number} eýýäm Başlyga iberildi.")
        if not shipment.is_itemized:
            raise WrongStep(NO_LIST)
        shipment.submitted_at = timezone.now()
        shipment.note = note or shipment.note
        shipment.updated_by = request.user
        shipment.save()
        if ImportSettings.current().notify_boss_in_chat:
            send_to_bosses(
                request.user,
                f"#{shipment.number} ({shipment.supplier}): öz bahasy "
                f"{dollars(shipment.landed_usd)}. Satuw bahalaryny goýuň."
                + (f"\n{note}" if note else ""),
            )
        return done(f"#{shipment.number} öz bahasy Başlyga iberildi", shipment)


@extend_schema(tags=["App: Logistics"], responses={200: OpenApiTypes.OBJECT})
class RemindView(LogisticsView):
    @extend_schema(request=None)
    @transaction.atomic
    def post(self, request, pk: str):
        shipment = find(pk)
        if not shipment.submitted_at or shipment.approved_at:
            raise WrongStep("Bu ýük Başlykda garaşmaýar.")
        send_to_bosses(
            request.user, f"Ýatlatma: #{shipment.number} satuw bahalaryna garaşýar."
        )
        return Response({"success": True, "message": "Başlyga çatda ýatladyldy"})


# ---------------------------------------------------------------- warehouse


def warehouse_people() -> list[Staff]:
    people = Staff.objects.filter(is_active=True).prefetch_related("roles")
    return [p for p in people if not p.is_baslyk and Panel.SKLADCY in p.get_panels()]


def tell_warehouse(shipment: Shipment, author: Staff) -> int:
    """A task for everyone in the warehouse. Call inside a transaction."""
    people = [p for p in warehouse_people() if p.pk != author.pk]
    if not people:
        return 0
    lines = [f"• {r.name} ({r.sku}): {shipment.base_qty(r)} sany" for r in shipment.rows[:50]]
    text = "\n".join(
        [f"Import ýüki kabul etmeli: #{shipment.number}, {shipment.container_no}".rstrip(", "),
         *lines]
    )
    create_directive(author, people, "Sklad", PANEL_TITLES[Panel.SKLADCY], text)
    shipment.warehouse_told_at = timezone.now()
    shipment.save(update_fields=["warehouse_told_at", "updated_at"])
    return len(people)


@extend_schema(tags=["App: Logistics"], responses={200: OpenApiTypes.OBJECT})
class NotifyWarehouseView(LogisticsView):
    @extend_schema(request=None)
    @transaction.atomic
    def post(self, request, pk: str):
        shipment = find_for_change(pk)
        if shipment.warehouse_told_at:
            raise WrongStep("Sklada eýýäm habar berildi.")
        if not (count := tell_warehouse(shipment, request.user)):
            raise serializers.ValidationError({"detail": "Skladda işjeň işgär ýok."})
        return done(f"#{shipment.number}: {count} skladça habar berildi", shipment)


# ---------------------------------------------------------------- customs


Category = ShipmentExpense.Category
FEES = (Category.BROKER, Category.STORAGE, Category.PLANNED)


def customs_payload(s: Shipment, current: ImportSettings) -> dict:
    total = lambda *kinds: sum(c.amount_usd for c in s.costs if c.category in kinds)
    paid, costs = s.paid_usd, s.costs_usd
    if s.costs and paid == costs:
        key, label = "cleared", "Tölendi"
    elif s.stage == Stage.WAREHOUSE:
        key, label = "received", s.get_stage_display()
    else:
        key, label = "in_customs", s.get_stage_display()
    breakdown = {}
    for cost in s.costs:
        breakdown[cost.category] = breakdown.get(cost.category, 0) + cost.amount_usd
    if not s.costs and costs:
        breakdown = {Category.PLANNED: costs}
    return {
        "id": s.code,
        "declarationNo": f"#{s.code}",
        "invoiceNo": f"#{s.number}",
        "batchId": s.code,
        "supplierShort": s.supplier.split(" ")[0],
        "supplierFull": s.supplier,
        "transportLabel": s.container_no or s.transport,
        "driverLabel": s.container_no,
        "customsDutyUsd": money(total(Category.DUTY)) or None,
        "transportUsd": money(total(Category.TRANSPORT)),
        "extraFeesUsd": money(total(*FEES) if s.costs else costs),
        "totalUsd": money(costs),
        "totalTmt": money(costs * s.rate(current)),
        "paidUsd": money(paid),
        "pendingUsd": money(costs - paid),
        "statusKey": key,
        "statusLabel": label,
        "isExpenseEntry": bool(s.costs),
        "breakdown": [{"label": k, "amountUsd": money(v)} for k, v in breakdown.items()],
    }


@extend_schema(tags=["App: Logistics"], responses={200: OpenApiTypes.OBJECT})
class CustomsView(LogisticsView):
    def get(self, request):
        current = ImportSettings.current()
        rows = list(shipments().filter(stage__gte=Stage.TRANSIT)[:LISTED])
        items = [customs_payload(s, current) for s in rows]
        inside = [s for s in rows if s.stage == Stage.CUSTOMS]
        month = [c for s in rows for c in s.costs if c.created_at >= start_of_month()]
        spent = sum(c.amount_usd for c in month)
        duty = sum(c.amount_usd for c in month if c.category == Category.DUTY and c.paid_at)
        freight = [c for c in month if c.category == Category.TRANSPORT]
        count = lambda *keys: sum(item["statusKey"] in keys for item in items)
        return Response(
            {
                "kpi": {
                    "inCustomsCount": len(inside),
                    "inCustomsSub": ", ".join(f"#{s.number}" for s in inside[:3]),
                    "totalExpensesUsd": money(spent),
                    "totalExpensesSub": f"{tmt(spent * current.exchange_rate)} • Şu aý",
                    "paidDutyUsd": money(duty),
                    "paidDutySub": "Şu aý tölendi",
                    "transportLogisticsUsd": money(sum(c.amount_usd for c in freight)),
                    "transportLogisticsSub": f"{len(freight)} ulag çykdajysy",
                },
                "counts": {
                    "all": len(items),
                    "inCustoms": count("in_customs"),
                    "paid": count("cleared", "received"),
                    "expenses": sum(item["isExpenseEntry"] for item in items),
                },
                "batchOptions": [
                    {"id": s.code, "label": f"#{s.number} ({s.supplier})"} for s in rows
                ],
                "items": items,
            }
        )


class CostInput(serializers.Serializer):
    recordId = serializers.CharField(max_length=64)
    category = serializers.ChoiceField(
        choices=[c for c in Category.values if c != Category.PLANNED]
    )
    amountUsd = serializers.DecimalField(
        max_digits=14, decimal_places=2, min_value=Decimal("0.01")
    )


@extend_schema(tags=["App: Logistics"], responses={201: OpenApiTypes.OBJECT})
class CustomsExpenseView(LogisticsView):
    @extend_schema(request=CostInput)
    @transaction.atomic
    def post(self, request):
        data = self.read(CostInput)
        shipment = find_for_change(data["recordId"])
        if shipment.approved_at:
            raise WrongStep("Başlyk bahalary tassyklady: öz bahasyny üýtgedip bolmaýar.")
        cost = ShipmentExpense.objects.create(
            shipment=shipment,
            category=data["category"],
            amount_usd=data["amountUsd"],
            created_by=request.user,
        )
        return Response(
            {
                "success": True,
                "message": f"#{shipment.number}: {money(cost.amount_usd)} USD "
                f"({cost.category}) öz bahasyna goşuldy",
            },
            status=status.HTTP_201_CREATED,
        )


@extend_schema(tags=["App: Logistics"], responses={200: OpenApiTypes.OBJECT})
class ConfirmPaymentView(LogisticsView):
    """Marks every unpaid expense as paid and notes the sum for the accountant."""

    @extend_schema(request=None)
    @transaction.atomic
    def patch(self, request, pk: str):
        shipment, current = find_for_change(pk), ImportSettings.current()
        if not shipment.costs and shipment.planned_costs_usd:
            ShipmentExpense.objects.create(
                shipment=shipment,
                category=Category.PLANNED,
                amount_usd=shipment.planned_costs_usd,
                created_by=request.user,
            )
        unpaid = list(shipment.expenses.filter(paid_at=None))
        if not unpaid:
            raise WrongStep("Töleg garaşýan çykdajy ýok.")
        total, rate = sum(cost.amount_usd for cost in unpaid), current.exchange_rate
        entry = FinanceEntry.objects.create(
            kind=FinanceEntry.Kind.EXPENSE,
            amount=cents(total * rate),
            category="Ulag & Ýangyç",
            counterparty=shipment.supplier,
            description=f"Import #{shipment.number}: gümrük we ulag, "
            f"{money(total)} USD x {rate.normalize():f}",
            created_by=request.user,
        )
        ShipmentExpense.objects.filter(pk__in=[cost.pk for cost in unpaid]).update(
            paid_at=timezone.now(), finance_entry=entry
        )
        return Response(
            {
                "success": True,
                "message": f"#{shipment.number}: {money(total)} USD tölegi tassyklandy we "
                f"buhgaltere geçirildi ({entry.code})",
            }
        )


# ---------------------------------------------------------------- settings


class SettingsInput(serializers.Serializer):
    currencyOption = serializers.CharField(max_length=255, required=False, allow_blank=True)
    exchangeRateTmt = serializers.DecimalField(
        max_digits=10, decimal_places=4, min_value=Decimal("0.01"), required=False
    )
    costAllocationRule = serializers.ChoiceField(choices=AllocationRule.values, required=False)
    notifyBossValuationChat = serializers.BooleanField(required=False)

    def validate_currencyOption(self, value):
        if value.startswith("EUR"):
            raise serializers.ValidationError("Ähli möçberler USD-de: EUR kursuny ulanyp bolmaýar.")
        return value


def settings_payload(current: ImportSettings, staff: Staff) -> dict:
    return {
        "currencyOption": f"USD ($) — {current.exchange_rate:.2f} TMT",
        "exchangeRateTmt": float(current.exchange_rate),
        "costAllocationRule": current.allocation_rule,
        "discrepancyAlertRule": "Islendik tapawutda (±1 sany) akt döret",
        "templateFormat": "",
        "valuationApprover": "Başlyk",
        # Nothing stands behind these switches
        **dict.fromkeys(
            ("autoShortagePdf", "autoNotifyBossOnMatch", "autoPushToWarehouseAndTiger",
             "twoFactorWhatsApp", "autoUpdateCustomsTir"), False,
        ),
        "notifyBossValuationChat": current.notify_boss_in_chat,
        "lastLoginText": short_time(staff.last_seen),
        "logoTigerHost": "Logo Tiger (diňe okamak)",
        "mainWarehouseLabel": "",
    }


@extend_schema(tags=["App: Logistics"], responses={200: OpenApiTypes.OBJECT})
class SettingsView(LogisticsView):
    """One set for the whole company. Prices Baslyk already approved keep their old rate."""

    def get(self, request):
        return Response({"settings": settings_payload(ImportSettings.current(), request.user)})

    @extend_schema(request=SettingsInput)
    @transaction.atomic
    def patch(self, request):
        data = self.read(SettingsInput)
        ImportSettings.current()
        current = ImportSettings.objects.select_for_update().get(pk=1)
        current.exchange_rate = data.get("exchangeRateTmt", current.exchange_rate)
        current.allocation_rule = data.get("costAllocationRule", current.allocation_rule)
        current.notify_boss_in_chat = data.get(
            "notifyBossValuationChat", current.notify_boss_in_chat
        )
        current.updated_by = request.user
        current.save()
        return Response(
            {
                "success": True,
                "message": f"Ýatda saklandy: 1 USD = {current.exchange_rate:.2f} TMT",
                "settings": settings_payload(current, request.user),
            }
        )


@extend_schema(tags=["App: Logistics"], responses={200: OpenApiTypes.OBJECT})
class IntegrationTestView(LogisticsView):
    write_access = ()

    @extend_schema(request=None)
    def post(self, request):
        latency = tiger_latency_ms()
        return Response(
            {
                "success": True,
                "latencyMs": latency,
                "message": f"Logo Tiger jogap berýär ({latency} ms), diňe okamak.",
            }
        )


# ---------------------------------------------------------------- Baslyk's prices


class PriceLineInput(serializers.Serializer):
    sku = serializers.CharField(max_length=64)
    bossPriceTmt = serializers.DecimalField(
        max_digits=14, decimal_places=2, min_value=Decimal("0.01")
    )

    def to_internal_value(self, data):
        # priceTmt was our own name before the contract had one
        if isinstance(data, dict) and "bossPriceTmt" not in data and "priceTmt" in data:
            data = {**data, "bossPriceTmt": data["priceTmt"]}
        return super().to_internal_value(data)


class PricesInput(serializers.Serializer):
    items = PriceLineInput(many=True, allow_empty=False, max_length=2000)

    def to_internal_value(self, data):
        if isinstance(data, dict) and "items" not in data and "prices" in data:
            data = {**data, "items": data["prices"]}
        return super().to_internal_value(data)


class ReturnInput(serializers.Serializer):
    note = serializers.CharField(max_length=2000)


@extend_schema(tags=["App: Başlyk"], responses={200: OpenApiTypes.OBJECT})
class BossValuationsView(AppView):
    """Imports waiting for retail prices, oldest first, then this month's finished ones."""

    permission_classes = (IsBaslyk,)

    def get(self, request):
        current = ImportSettings.current()
        waiting = shipments().filter(approved_at=None).exclude(submitted_at=None)
        waiting = list(waiting.order_by("submitted_at")[:LISTED])
        done = shipments().filter(approved_at__gte=start_of_month()).order_by("-approved_at")
        return Response(
            {
                "pendingCount": len(waiting),
                "batches": [
                    {"batch": valuation_summary(s, current), "items": valuation_items(s, current)}
                    for s in (*waiting, *done[:LISTED])
                ],
            }
        )


def find_submitted(pk: str) -> Shipment:
    shipment = find_for_change(pk)
    if shipment.approved_at:
        raise WrongStep(f"#{shipment.number} bahalary eýýäm tassyklandy.")
    if not shipment.submitted_at:
        raise WrongStep(f"#{shipment.number} entek iberilmedi.")
    return shipment


@extend_schema(tags=["App: Başlyk"], responses={200: OpenApiTypes.OBJECT})
class BossApproveView(AppView):
    """
    Every product needs a price. New prices go to the Tiger operator's list, and the
    warehouse gets a task to receive the goods.
    """

    permission_classes = (IsBaslyk,)

    @extend_schema(request=PricesInput)
    @transaction.atomic
    def post(self, request, pk: str):
        rows = self.read(PricesInput)["items"]
        prices = {row["sku"]: row["bossPriceTmt"] for row in rows}
        shipment, current = find_submitted(pk), ImportSettings.current()
        lines = {line.sku: line for line in shipment.rows if shipment.base_qty(line)}
        if len(prices) != len(rows) or set(prices) - set(lines):
            raise serializers.ValidationError({"items": "Näbelli ýa-da gaýtalanýan kod."})
        if missing := [line.name for sku, line in lines.items() if sku not in prices]:
            raise serializers.ValidationError(
                {"items": f"Baha goýulmady: {', '.join(missing[:3])}"}
            )
        sent = 0
        for sku, line in lines.items():
            known = get_product(sku)
            line.retail_price = prices[sku]
            if known is None or Decimal(str(known["price"] or 0)) != prices[sku]:
                product = known or {"code": sku, "name": line.name, "price": 0}
                line.price_change = set_price(product, prices[sku], request.user)
                sent += 1
            line.save(update_fields=["retail_price", "price_change"])
        shipment.approved_at = timezone.now()
        shipment.approved_by = request.user
        shipment.approved_rate = current.exchange_rate
        shipment.approved_rule = current.allocation_rule
        shipment.updated_by = request.user
        shipment.save()
        if not shipment.warehouse_told_at:
            tell_warehouse(shipment, request.user)
        return done(
            f"#{shipment.number}: {len(lines)} baha tassyklandy, {sent} sanysy Logo Tiger "
            "operatoryna iberildi",
            shipment,
        )


@extend_schema(tags=["App: Başlyk"], responses={200: OpenApiTypes.OBJECT})
class BossReturnView(AppView):
    """Sends it back to logistics, who may then correct the count and the expenses."""

    permission_classes = (IsBaslyk,)

    @extend_schema(request=ReturnInput)
    @transaction.atomic
    def post(self, request, pk: str):
        note, shipment = self.read(ReturnInput)["note"], find_submitted(pk)
        shipment.submitted_at = shipment.finalized_at = None
        shipment.updated_by = request.user
        shipment.save()
        people = [
            p for p in Staff.objects.filter(is_active=True).prefetch_related("roles")
            if not p.is_baslyk and Panel.LOGISTIKACY in p.get_panels()
        ]
        if people:
            create_directive(
                request.user, people, "Logistika", PANEL_TITLES[Panel.LOGISTIKACY],
                f"#{shipment.number} yzyna gaýtaryldy: {note}",
            )
        return done(f"#{shipment.number} logistika gaýtaryldy", shipment)
