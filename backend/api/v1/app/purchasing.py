"""
Purchasing panel (Üpjünçilik), and the pages where Baslyk and the accountant decide.
Money and goods from here wait for the Tiger operator like everything else.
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
from rest_framework.exceptions import APIException, PermissionDenied
from rest_framework.response import Response

from api.v1.common.permissions import IsBaslyk
from crm.models import FinanceEntry, StockMovement
from purchasing.models import (
    PurchaseOrder,
    PurchasePayment,
    PurchaseRequest,
    PurchaseSettings,
    Quote,
    ReceivingAct,
    Supplier,
    first_number,
)
from tiger.client import TigerConnectionError
from tiger.services import get_product
from users.enums import AccessKey, Panel
from users.models import Staff
from users.phones import format_phone, normalize_phone

from .auth import display_name
from .chat import send_direct, send_to_bosses
from .checks import tiger_latency_ms
from .common import AppView, PanelAccess, UnavailableView, money, short_time, tmt
from .directives import create_directive, panel_title
from .notifications import Kind, notify, people_with
from .seller import start_of_day, start_of_month
from .sellers import short_name

OrderStatus, Urgency = PurchaseOrder.Status, PurchaseRequest.Urgency
Stage, Method, Category = PurchasePayment.Stage, PurchasePayment.Method, Supplier.Category
DONE = (OrderStatus.APPROVED, OrderStatus.ARRIVED)
ORDER_VIEW = {
    # status: (label, tone, pipeline step, list tab)
    OrderStatus.DRAFT: ("Baha barlagda", "yellow", 2, "approval"),
    OrderStatus.WAITING: ("Başlyk tassyk.", "yellow", 3, "approval"),
    OrderStatus.DIRECTOR: ("Tassyklandy", "yellow", 3, "approval"),
    OrderStatus.APPROVED: ("Ýolda", "blue", 4, "in_transit"),
    OrderStatus.ARRIVED: ("✓ Sklada geldi", "green", 4, "arrived"),
}
PAYMENT_VIEW = {
    Stage.BOSS: ("Başlyk tassyk.", "yellow", "approval"),
    Stage.ACCOUNTANT: ("Buhgalterde", "yellow", "pending"),
    Stage.PAID: ("✓ Tölendi", "green", "paid"),
    Stage.REJECTED: ("Ret edildi", "yellow", "approval"),
}
MAIN_WAREHOUSE = "Baş Sklad"
LISTED, MAX_FILE = 300, 10 * 1024 * 1024


class WrongStep(APIException):
    """The order, invoice or act is not at the point this action needs."""

    status_code = status.HTTP_409_CONFLICT
    default_code = "order_state"


def by_code(prefix: str, text: str) -> Q:
    """PO-2026-108, #PO-2026-108 or the bare number."""
    match = re.fullmatch(rf"(?:{prefix}-\d{{4}}-)?(\d{{1,9}})", text.strip().lstrip("#"))
    if match is None:
        raise Http404
    return Q(pk=int(match[1]))


def lock(model, text: str):
    return get_object_or_404(model.objects.select_for_update(), by_code(model.prefix, text))


def positive():
    return serializers.DecimalField(max_digits=14, decimal_places=2, min_value=Decimal("0.01"))


class PurchasingView(AppView):
    permission_classes = (PanelAccess,)
    panel = Panel.UPJUNCILIK


class SharedView(PurchasingView):
    """Pages the warehouse needs too: asking for goods and taking them over."""

    @property
    def panel(self):
        user = self.request.user
        mine = user.get_panels() if user.is_authenticated else []
        return Panel.SKLADCY if Panel.SKLADCY in mine else Panel.UPJUNCILIK


# ---------------------------------------------------------------- orders


def orders():
    return PurchaseOrder.objects.select_related("created_by", "approved_by").prefetch_related(
        "quotes", "requests__created_by", "payments"
    )


def supplier_phones() -> dict[str, str]:
    return {name: phone for name, phone in Supplier.objects.values_list("name", "contact_phone")}


def quote_rows(order: PurchaseOrder) -> list[dict]:
    quotes = list(order.quotes.all())
    best = min((q.total for q in quotes), default=Decimal(0))
    pieces = first_number(order.quantity_text) or Decimal(1)
    return [
        {
            "id": str(q.pk),
            "supplierName": q.supplier_name,
            "unitPriceTmt": money(q.total / pieces) if pieces else 0,
            "totalPriceTmt": money(q.total),
            "deliveryDays": q.delivery_time,
            "rating": 0,  # nobody rates suppliers yet
            "isRecommended": q.is_chosen,
            "diffFromBestTmt": money(q.total - best),
            "note": q.note,
        }
        for q in quotes
    ]


def saved_money(order: PurchaseOrder) -> Decimal:
    """The dearest quote minus the chosen price; nothing to compare with one quote."""
    totals = [q.total for q in order.quotes.all()]
    return max(max(totals) - order.total, Decimal(0)) if len(totals) > 1 else Decimal(0)


def approval_text(order: PurchaseOrder) -> str:
    if order.status in DONE:
        by = order.accepted_by or order.approved_by
        return f"Tassyklady: {display_name(by)}" if by else "Tassyklandy"
    if order.status == OrderStatus.WAITING:
        return "Başlygyň tassyklamasyna garaşýar"
    if order.status == OrderStatus.DIRECTOR:
        return "Kommersiýa direktoryna garaşýar"
    if order.sent_back == "boss_rejected":
        return f"Başlyk ret etdi: {order.decision_note}"
    if order.sent_back:
        return f"Direktor yzyna gaýtardy: {order.decision_note}"
    return "Başlyga iberilmedi"


def approval_stage(order: PurchaseOrder) -> str | None:
    """The app's name for where the order is between Baslyk and the director."""
    if order.status == OrderStatus.DRAFT:
        return order.sent_back or None
    return {
        OrderStatus.WAITING: "boss_pending", OrderStatus.DIRECTOR: "commercial_pending",
    }.get(order.status, "accepted")


def order_payload(order: PurchaseOrder, rules: PurchaseSettings, phones: dict) -> dict:
    label, tone, step, tab = ORDER_VIEW[order.status]
    requests, quotes = list(order.requests.all()), quote_rows(order)
    codes = " + ".join(f"#{r.code}" for r in requests)
    saved = saved_money(order)
    asked = requests[0].created_by if requests else order.created_by
    tabs = ["all"]
    if requests:
        tabs.append("requests")
    if order.status == OrderStatus.DRAFT:
        tabs.append("quotes")
    if order.status in (OrderStatus.WAITING, OrderStatus.DIRECTOR) or any(
        p.stage in (Stage.BOSS, Stage.ACCOUNTANT) for p in order.payments.all()
    ):
        tabs.append("payments")
    payload = {
        "id": order.code,
        "poCode": f"#{order.code}",
        "orderDate": timezone.localtime(order.created_at).strftime("%d.%m.%Y"),
        "requestCode": codes,
        "shortRequestCode": codes,
        "materialName": order.material,
        "detailItemSummary": f"{order.quantity_text} {order.material}".strip(),
        "supplierName": order.supplier_name,
        "supplierPhone": format_phone(phones.get(order.supplier_name, "")),
        "quantityText": order.quantity_text,
        "totalPriceTmt": money(order.total),
        "expectedDeliveryText": next((q["deliveryDays"] for q in quotes if q["isRecommended"]), ""),
        "pipelineStep": step,
        "status": label,
        "statusTone": tone,
        "requestedBy": f"{display_name(asked)} ({panel_title(asked)})",
        "selectedSupplierNote": order.supplier_name or "Üpjünçi saýlanmady",
        "priceComparisonText": f"{len(quotes)} / {rules.min_quotes} teklip"
        + (f", {tmt(saved)} tygşytlandy" if saved else ""),
        "paymentMethodLabel": order.payment_method,
        "approvalStatusLabel": approval_text(order),
        "approvalSubmitted": order.status != OrderStatus.DRAFT,
        "whatsappSent": False,
        "tabCategories": tabs,
        "orderListTab": tab,
        "quotes": quotes,
    }
    if stage := approval_stage(order):
        payload["approvalStage"] = stage
        payload["approvalNote"] = order.decision_note
        payload["approvalChangedLabel"] = changed_text(order)
    return payload


def changed_text(order: PurchaseOrder) -> str:
    return short_time(order.decided_at or order.submitted_at)


def one_order(order: PurchaseOrder) -> dict:
    return order_payload(
        orders().get(pk=order.pk), PurchaseSettings.current(), supplier_phones()
    )


def choose_quote(order: PurchaseOrder, quote: Quote) -> None:
    order.quotes.exclude(pk=quote.pk).update(is_chosen=False)
    Quote.objects.filter(pk=quote.pk).update(is_chosen=True)
    order.supplier_name, order.total = quote.supplier_name, quote.total
    order.save(update_fields=["supplier_name", "total"])


def make_order(author: Staff, material: str, quantity: str, supplier: str, total, method="") -> PurchaseOrder:
    """The named supplier's price becomes the first quote. Call inside a transaction."""
    order = PurchaseOrder.objects.create(
        created_by=author, material=material, quantity_text=quantity[:100],
        supplier_name=supplier, total=total, payment_method=method,
    )
    if supplier and total:
        known = Supplier.objects.filter(name=supplier).first()
        Quote.objects.create(
            order=order, supplier_name=supplier, total=total, is_chosen=True,
            delivery_time=known.delivery_time if known else "",
        )
    return order


def known_name(name: str) -> str:
    """The supplier's name as it is saved, so that one supplier is not written two ways."""
    name = name.strip()
    found = Supplier.objects.filter(name__iexact=name).first() if name else None
    return found.name if found else name


class PurchaseOrderInput(serializers.Serializer):
    requestCode = serializers.CharField(max_length=255, required=False, allow_blank=True)
    materialName = serializers.CharField(max_length=2000)
    supplierName = serializers.CharField(max_length=255)
    quantityText = serializers.CharField(max_length=100)
    totalPriceTmt = positive()
    paymentMethodLabel = serializers.CharField(max_length=50, required=False, allow_blank=True)


@extend_schema(tags=["App: Purchasing"], responses={200: OpenApiTypes.OBJECT})
class OrdersView(PurchasingView):
    @extend_schema(
        parameters=[OpenApiParameter(n, OpenApiTypes.STR) for n in ("status", "supplier")]
    )
    def get(self, request):
        rules, phones, rows = PurchaseSettings.current(), supplier_phones(), list(orders()[:LISTED])
        payloads = [order_payload(o, rules, phones) for o in rows]
        tab = lambda name: [p for p in payloads if p["orderListTab"] == name]
        waiting = [o for o in rows if o.status in (OrderStatus.WAITING, OrderStatus.DIRECTOR)]
        month = [o for o in rows if o.created_at >= start_of_month()]
        shown, query = payloads, request.query_params
        if (wanted := query.get("status")) and wanted != "all":
            shown = tab(wanted)
        if (supplier := query.get("supplier")) and supplier != "all":
            shown = [p for p in shown if p["supplierName"] == supplier]
        return Response(
            {
                "kpi": {
                    "totalOrdersCount": len(rows),
                    "totalOrdersSub": f"{len(rows) - len(tab('arrived'))} aktiw",
                    "pendingApprovalCount": len(waiting),
                    "pendingApprovalSub": tmt(sum(o.total for o in waiting)),
                    "inTransitCount": len(tab("in_transit")),
                    "inTransitSub": "Tassyklanan, sklada gelmedi",
                    "savingsTmt": money(sum(saved_money(o) for o in month if o.status in DONE)),
                    "savingsSub": "Şu aý, iň gymmat teklip bilen deňeşdirilende",
                },
                "tabCounts": {
                    "all": len(rows),
                    **{name: len(tab(name)) for name in ("approval", "in_transit", "arrived")},
                },
                "suppliers": sorted({o.supplier_name for o in rows if o.supplier_name}),
                "minQuotesRequired": rules.min_quotes,
                "maxOrderLimitTmt": money(rules.max_order_limit),
                "orders": shown,
            }
        )

    @extend_schema(request=PurchaseOrderInput, responses={201: OpenApiTypes.OBJECT})
    @transaction.atomic
    def post(self, request):
        data = self.read(PurchaseOrderInput)
        order = make_order(
            request.user, data["materialName"], data["quantityText"],
            known_name(data["supplierName"]), data["totalPriceTmt"],
            data.get("paymentMethodLabel", ""),
        )
        # The form carries a request as text: "Sklad #TL-2026-43"
        if match := re.search(r"TL-\d{4}-(\d{1,9})", data.get("requestCode", "")):
            PurchaseRequest.objects.filter(pk=int(match[1]), order=None).update(order=order)
        return Response(
            {"success": True, "message": f"#{order.code} döredildi", "order": one_order(order)},
            status=status.HTTP_201_CREATED,
        )


class QuoteInput(serializers.Serializer):
    supplierName = serializers.CharField(max_length=255)
    totalPriceTmt = positive()
    deliveryDays = serializers.CharField(max_length=100, required=False, allow_blank=True)
    note = serializers.CharField(max_length=500, required=False, allow_blank=True)


class ChooseInput(serializers.Serializer):
    recommendedQuoteId = serializers.IntegerField()


@extend_schema(tags=["App: Purchasing"], responses={200: OpenApiTypes.OBJECT})
class QuotesView(PurchasingView):
    """PATCH chooses a quote. POST adds one or corrects it; the contract has no call for that."""

    def draft(self, pk: str) -> PurchaseOrder:
        order = lock(PurchaseOrder, pk)
        if order.status != OrderStatus.DRAFT:
            raise WrongStep(f"#{order.code} eýýäm iberildi: bahany üýtgedip bolmaýar.")
        return order

    @extend_schema(request=ChooseInput)
    @transaction.atomic
    def patch(self, request, pk: str):
        order = self.draft(pk)
        quote = get_object_or_404(order.quotes, pk=self.read(ChooseInput)["recommendedQuoteId"])
        choose_quote(order, quote)
        return Response(
            {
                "success": True,
                "message": f"#{order.code}: {quote.supplier_name} saýlandy",
                "order": one_order(order),
            }
        )

    @extend_schema(request=QuoteInput, responses={201: OpenApiTypes.OBJECT})
    @transaction.atomic
    def post(self, request, pk: str):
        order, data = self.draft(pk), self.read(QuoteInput)
        quote, _ = Quote.objects.update_or_create(
            order=order,
            supplier_name=known_name(data["supplierName"]),
            defaults={
                "total": data["totalPriceTmt"],
                "delivery_time": data.get("deliveryDays", ""),
                "note": data.get("note", ""),
            },
        )
        if quote.is_chosen or not order.quotes.filter(is_chosen=True).exists():
            choose_quote(order, quote)
        return Response(
            {
                "success": True,
                "message": f"#{order.code}: {quote.supplier_name} teklibi ýazyldy",
                "order": one_order(order),
            },
            status=status.HTTP_201_CREATED,
        )


@extend_schema(tags=["App: Purchasing"], responses={200: OpenApiTypes.OBJECT})
class SubmitView(PurchasingView):
    """Every order goes to Baslyk first and then to the commercial director."""

    @extend_schema(request=None)
    @transaction.atomic
    def post(self, request, pk: str):
        order = lock(PurchaseOrder, pk)
        if order.status != OrderStatus.DRAFT:
            raise WrongStep(f"#{order.code} eýýäm iberildi.")
        if not order.supplier_name or not order.total:
            raise WrongStep("Ilki üpjünçini we bahany giriziň.")
        order.submitted_at, order.decided_at = timezone.now(), None
        order.decision_note = order.sent_back = ""
        order.approved_at = order.approved_by = order.accepted_by = None
        order.status = OrderStatus.WAITING
        order.save()
        send_to_bosses(
            request.user,
            f"#{order.code} satyn alyş sargydy tassyklamaňyza garaşýar: {order.material}, "
            f"{order.supplier_name}, {tmt(order.total)} ({order.quotes.count()} teklip).",
        )
        message = f"#{order.code} Başlyga iberildi"
        return Response(
            {
                "success": True,
                "message": message,
                "orderId": order.code,
                "status": ORDER_VIEW[order.status][0],
                "approvalStatusLabel": approval_text(order),
            }
        )


@extend_schema(tags=["App: Not available yet"], responses={409: OpenApiTypes.OBJECT})
class MessageSupplierView(UnavailableView):
    """WhatsApp and price inquiries: nothing can reach a supplier from the server."""

    panel = Panel.UPJUNCILIK
    reason = "Üpjünçä habar iberip bolmaýar: WhatsApp birikdirilmedi. Jaň ediň."

    @extend_schema(request=None)
    def post(self, request, *args, **kwargs):
        return self.refuse(request)


# ---------------------------------------------------------------- requests


def requests():
    return PurchaseRequest.objects.select_related("created_by", "order")


def request_payload(row: PurchaseRequest) -> dict:
    known = row.stock_then is not None
    stock = f"{money(row.stock_then)} {row.stock_unit}".strip() if known else ""
    return {
        "id": row.code,
        "requestCode": f"#{row.code}",
        "createdAtLabel": short_time(row.created_at),
        "productName": row.product,
        "skuCategoryText": " • ".join(part for part in (row.sku, row.category) if part),
        "skuCode": row.sku,
        "stockLimitText": stock,
        "stockCritical": known and row.stock_then <= 0,
        "requestedQtyText": row.quantity_text,
        "urgency": row.urgency,
        "statusLabel": f"Sargyt #{row.order.code}" if row.order else "Täze",
        "statusTone": "blue" if row.order else "yellow",
        "isConverted": row.order is not None,
        "convertedPoCode": f"#{row.order.code}" if row.order else None,
        "requestedBy": f"{display_name(row.created_by)} ({panel_title(row.created_by)})",
        "currentStockDetail": f"{stock} (soralan wagty)" if known else "Logo Tiger-da ýok",
        "estimatedCostTmt": money(row.estimated_cost),
        "estimatedCostText": f"~{tmt(row.estimated_cost)}" if row.estimated_cost else "",
        "warehouseNote": row.note,
    }


def stock_now(sku: str) -> dict:
    """A request must never fail because Tiger is down, so the stock is then left empty."""
    try:
        product = get_product(sku) if sku else None
    except TigerConnectionError:
        product = None
    if product is None:
        return {}
    return {"stock_then": product["stock"], "stock_unit": product["unit"] or ""}


class RequestInput(serializers.Serializer):
    productName = serializers.CharField(max_length=255)
    skuCode = serializers.CharField(max_length=64, required=False, allow_blank=True)
    category = serializers.CharField(max_length=255, required=False, allow_blank=True)
    requestedQtyText = serializers.CharField(max_length=100)
    urgency = serializers.ChoiceField(choices=Urgency.values, default=Urgency.MEDIUM)
    estimatedCostTmt = serializers.DecimalField(
        max_digits=14, decimal_places=2, min_value=Decimal(0), default=Decimal(0)
    )
    warehouseNote = serializers.CharField(max_length=2000, required=False, allow_blank=True)

    def validate_skuCode(self, value):
        return "" if value.strip() == "SKU-" else value.strip()  # the form starts with it


@extend_schema(tags=["App: Purchasing"], responses={200: OpenApiTypes.OBJECT})
class RequestsView(SharedView):
    @extend_schema(
        parameters=[OpenApiParameter(n, OpenApiTypes.STR) for n in ("urgency", "status")]
    )
    def get(self, request):
        rows = list(requests()[:LISTED])
        new = [r for r in rows if r.order is None]
        urgent = [r for r in rows if r.urgency == Urgency.URGENT]
        urgent_new = [r for r in urgent if r.order is None]
        done = [r for r in rows if r.order is not None]
        shown = {"urgent": urgent, "new": new, "converted": done}.get(
            request.query_params.get("status"), rows
        )
        if (urgency := request.query_params.get("urgency")) in Urgency.values:
            shown = [r for r in shown if r.urgency == urgency]
        return Response(
            {
                "kpi": {
                    "newRequestsCount": len(new),
                    "newRequestsSub": f"{len(urgent_new)} gyssagly",
                    "urgentItemsCount": len(urgent_new),
                    "urgentItemsSub": ", ".join(r.product for r in urgent_new[:2]),
                    "convertedCount": len(done),
                    "convertedSub": "Sargyda öwrüldi",
                    "plannedBudgetTmt": money(sum(r.estimated_cost for r in new)),
                    "plannedBudgetSub": f"{len(new)} täze talap üçin çaklama",
                },
                "tabCounts": {
                    "all": len(rows), "urgent": len(urgent), "new": len(new), "converted": len(done),
                },
                "urgentUnconvertedCount": len(urgent_new),
                "quickSuppliers": list(Supplier.objects.values_list("name", flat=True)[:50]),
                "requests": [request_payload(r) for r in shown],
            }
        )

    @extend_schema(request=RequestInput, responses={201: OpenApiTypes.OBJECT})
    def post(self, request):
        data = self.read(RequestInput)
        row = PurchaseRequest.objects.create(
            created_by=request.user,
            product=data["productName"],
            sku=data.get("skuCode", ""),
            category=data.get("category", ""),
            quantity_text=data["requestedQtyText"],
            urgency=data["urgency"],
            estimated_cost=data["estimatedCostTmt"],
            note=data.get("warehouseNote", ""),
            **stock_now(data.get("skuCode", "")),
        )
        return Response(
            {
                "success": True,
                "message": f"#{row.code} talaby döredildi",
                "request": request_payload(row),
            },
            status=status.HTTP_201_CREATED,
        )


def cheapest_supplier(sku: str) -> Supplier | None:
    rows = Supplier.objects.filter(sku__iexact=sku).exclude(unit_price=None) if sku else None
    return rows.order_by("unit_price").first() if rows is not None else None


@extend_schema(tags=["App: Purchasing"], responses={201: OpenApiTypes.OBJECT})
class ConvertView(PurchasingView):
    """The order starts with the estimated cost and, if known, the cheapest supplier."""

    @extend_schema(request=None)
    @transaction.atomic
    def post(self, request, pk: str):
        row = lock(PurchaseRequest, pk)
        if row.order_id:
            raise WrongStep(f"#{row.code} eýýäm sargyda öwrüldi.")
        supplier = cheapest_supplier(row.sku)
        order = make_order(
            request.user, row.product, row.quantity_text, supplier.name if supplier else "",
            row.estimated_cost,
        )
        row.order = order
        row.save(update_fields=["order"])
        message = f"#{row.code} → #{order.code}"
        if supplier is None:
            message += ". Üpjünçini saýlaň"
        return Response(
            {"success": True, "message": message, "poCode": f"#{order.code}", "orderId": order.code},
            status=status.HTTP_201_CREATED,
        )


class MergeInput(serializers.Serializer):
    supplierName = serializers.CharField(max_length=255)


@extend_schema(tags=["App: Purchasing"], responses={201: OpenApiTypes.OBJECT})
class MergeView(PurchasingView):
    """One order for every urgent request that has none."""

    @extend_schema(request=MergeInput)
    @transaction.atomic
    def post(self, request):
        supplier = known_name(self.read(MergeInput)["supplierName"])
        rows = list(
            PurchaseRequest.objects.select_for_update().filter(urgency=Urgency.URGENT, order=None)
        )
        if not rows:
            raise WrongStep("Birleşdirer ýaly täze gyssagly talap ýok.")
        order = make_order(
            request.user,
            ", ".join(f"{r.product} ({r.quantity_text})" if r.quantity_text else r.product for r in rows),
            f"{len(rows)} haryt",
            supplier,
            sum(r.estimated_cost for r in rows),
        )
        PurchaseRequest.objects.filter(pk__in=[r.pk for r in rows]).update(order=order)
        return Response(
            {
                "success": True,
                "message": f"{len(rows)} gyssagly talap birleşdirildi: #{order.code}",
                "poCode": f"#{order.code}",
                "mergedCount": len(rows),
            },
            status=status.HTTP_201_CREATED,
        )


# ---------------------------------------------------------------- suppliers


def sku_of(product: str) -> str:
    """The form has no code field: "MDF 18mm" -> MDF-18MM, as the app writes it."""
    return re.sub(r"[^\w]+", "-", product.upper()).strip("-")[:64]


def price_text(row: Supplier) -> str:
    return f"{money(row.unit_price)} TMT / {row.unit}".rstrip(" /") if row.unit_price else ""


def supplier_payload(row: Supplier, cheapest: dict, counts: dict) -> dict:
    dear = bool(row.unit_price and row.unit_price > cheapest.get(row.sku, row.unit_price))
    number, spent = counts.get(row.name, (0, 0))
    label = row.get_category_display()
    return {
        "id": str(row.pk),
        "name": row.name,
        "categorySub": " • ".join(part for part in (label, row.city) if part),
        "categoryTab": row.category,
        "categoryFull": f"{label} ({row.product})" if row.product else label,
        "primarySku": row.sku,
        "primaryProductName": row.product,
        "primaryPriceText": " — ".join(part for part in (row.product, price_text(row)) if part),
        "unitPriceTmt": money(row.unit_price),
        "unitLabel": row.unit,
        "deliverySla": row.delivery_time,
        "rating": 0,
        "ratingBadgeLabel": "",
        "paymentTerms": row.payment_terms,
        "statusLabel": "Baha ýokary" if dear else "Aktiw",
        "statusTone": "yellow" if dear else "green",
        "contactPerson": row.contact_person,
        "contactPhone": format_phone(row.contact_phone),
        "yearlyOrdersSummary": f"{number} sargyt • {tmt(spent)}",
        "onTimeDeliveryText": "",
        "contractNote": "",
    }


def supplier_facts() -> tuple[dict, dict]:
    """Cheapest price per code, and this year's orders per supplier."""
    cheapest: dict[str, Decimal] = {}
    for sku, price in Supplier.objects.exclude(unit_price=None).exclude(sku="").values_list(
        "sku", "unit_price"
    ):
        cheapest[sku] = min(price, cheapest.get(sku, price))
    counts: dict[str, tuple] = {}
    year = start_of_day().replace(month=1, day=1)
    for name, total in PurchaseOrder.objects.filter(
        status__in=DONE, created_at__gte=year
    ).values_list("supplier_name", "total"):
        number, spent = counts.get(name, (0, 0))
        counts[name] = (number + 1, spent + total)
    return cheapest, counts


class SupplierInput(serializers.Serializer):
    name = serializers.CharField(max_length=255)
    categoryTab = serializers.ChoiceField(choices=Category.values)
    city = serializers.CharField(max_length=100, required=False, allow_blank=True)
    contactPerson = serializers.CharField(max_length=255, required=False, allow_blank=True)
    contactPhone = serializers.CharField(max_length=50, required=False, allow_blank=True)
    primaryProductName = serializers.CharField(max_length=255, required=False, allow_blank=True)
    primarySku = serializers.CharField(max_length=64, required=False, allow_blank=True)
    unitPriceTmt = serializers.DecimalField(
        max_digits=14, decimal_places=2, min_value=Decimal(0), required=False, allow_null=True
    )
    unitLabel = serializers.CharField(max_length=30, required=False, allow_blank=True)
    deliverySla = serializers.CharField(max_length=100, required=False, allow_blank=True)
    paymentTerms = serializers.CharField(max_length=255, required=False, allow_blank=True)

    def validate_contactPhone(self, value):
        return "" if sum(c.isdigit() for c in value) <= 5 else normalize_phone(value)


def supplier_fields(data: dict) -> dict:
    names = {
        "name": "name", "categoryTab": "category", "city": "city",
        "contactPerson": "contact_person", "contactPhone": "contact_phone",
        "primaryProductName": "product", "primarySku": "sku", "unitPriceTmt": "unit_price",
        "unitLabel": "unit", "deliverySla": "delivery_time", "paymentTerms": "payment_terms",
    }
    fields = {field: data[key] for key, field in names.items() if key in data}
    if fields.get("product") and not fields.get("sku"):
        fields["sku"] = sku_of(fields["product"])
    if "sku" in fields:
        fields["sku"] = fields["sku"].upper()
    if "unit_price" in fields:
        fields["unit_price"] = fields["unit_price"] or None
    return fields


@extend_schema(tags=["App: Purchasing"], responses={200: OpenApiTypes.OBJECT})
class SuppliersView(PurchasingView):
    @extend_schema(
        parameters=[OpenApiParameter(n, OpenApiTypes.STR) for n in ("category", "search")]
    )
    def get(self, request):
        rows, (cheapest, counts) = list(Supplier.objects.all()), supplier_facts()
        shown = rows
        if (category := request.query_params.get("category")) in Category.values:
            shown = [r for r in shown if r.category == category]
        if words := (request.query_params.get("search") or "").strip().casefold():
            shown = [
                r for r in shown
                if words in f"{r.name} {r.product} {r.sku} {r.city} {r.contact_phone}".casefold()
            ]
        top = max(counts.items(), key=lambda item: item[1][1], default=None)
        saved = sum(
            saved_money(o)
            for o in orders().filter(status__in=DONE, created_at__gte=start_of_month())
        )
        return Response(
            {
                "kpi": {
                    "activeSuppliersCount": len(rows),
                    "activeSuppliersSub": "",
                    "activeCatalogsCount": sum(r.unit_price is not None for r in rows),
                    "activeCatalogsSub": "Bahasy girizilen",
                    "topSupplierName": top[0] if top else "",
                    "topSupplierSub": f"{top[1][0]} sargyt • {tmt(top[1][1])}" if top else "",
                    "avgSavingsHeadline": tmt(saved),
                    "avgSavingsSub": "Şu aý tygşytlandy",
                },
                "tabCounts": {
                    "all": len(rows),
                    **{c: sum(r.category == c for r in rows) for c in Category.values},
                },
                "categories": ["Ähli kategoriýalar", *Category.labels],
                "suppliers": [supplier_payload(r, cheapest, counts) for r in shown],
            }
        )

    @extend_schema(request=SupplierInput, responses={201: OpenApiTypes.OBJECT})
    def post(self, request):
        fields = supplier_fields(self.read(SupplierInput))
        if Supplier.objects.filter(name__iexact=fields["name"]).exists():
            raise serializers.ValidationError({"name": f"{fields['name']} eýýäm bar."})
        try:
            with transaction.atomic():
                row = Supplier.objects.create(created_by=request.user, **fields)
        except IntegrityError:
            raise serializers.ValidationError({"name": f"{fields['name']} eýýäm bar."})
        return Response(
            {
                "success": True,
                "message": f"{row.name} üpjünçilere goşuldy",
                "supplier": supplier_payload(row, *supplier_facts()),
            },
            status=status.HTTP_201_CREATED,
        )


@extend_schema(tags=["App: Purchasing"], responses={200: OpenApiTypes.OBJECT})
class SupplierView(PurchasingView):
    """Not in the contract: a new price or phone number of a supplier."""

    @extend_schema(request=SupplierInput)
    def patch(self, request, pk: int):
        row = get_object_or_404(Supplier, pk=pk)
        fields = supplier_fields(self.read(SupplierInput, partial=True))
        name = fields.get("name", row.name)
        if Supplier.objects.filter(name__iexact=name).exclude(pk=pk).exists():
            raise serializers.ValidationError({"name": f"{name} eýýäm bar."})
        for field, value in fields.items():
            setattr(row, field, value)
        row.save()
        return Response(
            {
                "success": True,
                "message": f"{row.name} täzelendi",
                "supplier": supplier_payload(row, *supplier_facts()),
            }
        )


@extend_schema(tags=["App: Purchasing"], responses={200: OpenApiTypes.OBJECT})
class PriceCompareView(PurchasingView):
    @extend_schema(parameters=[OpenApiParameter("sku", OpenApiTypes.STR)])
    def get(self, request):
        sku = (request.query_params.get("sku") or "").strip().upper()
        rows = list(
            Supplier.objects.filter(sku=sku).exclude(unit_price=None).order_by("unit_price", "name")
        ) if sku else []
        best = rows[0].unit_price if rows else 0
        return Response(
            {
                "sku": sku,
                "productLabel": rows[0].product if rows else "",
                "rows": [
                    {
                        "supplierName": r.name,
                        "priceText": price_text(r),
                        "diffText": f"+{money(r.unit_price - best)} TMT"
                        if r.unit_price > best else "Iň arzan",
                        "isCheapest": r.unit_price == best,
                    }
                    for r in rows
                ],
            }
        )


# ---------------------------------------------------------------- payments


def payments():
    return PurchasePayment.objects.select_related("order", "created_by").prefetch_related(
        "order__requests"
    )


def file_size(file) -> str:
    try:
        size = file.size if file else 0
    except OSError:
        size = 0
    return f"{max(1, size // 1024)} KB" if size else ""


def payment_payload(row: PurchasePayment) -> dict:
    label, tone, tab = PAYMENT_VIEW[row.stage]
    half = row.method == Method.ADVANCE
    payload = {
        "id": row.code,
        "invoiceCode": f"#{row.code}",
        "poShortLabel": f"Sargyt #{row.order.code}",
        "poFullCode": f"#{row.order.code}",
        "requestCode": ", ".join(f"#{r.code}" for r in row.order.requests.all()),
        "supplierName": row.order.supplier_name,
        "supplierBankVerified": False,
        "paymentMethod": row.method,
        "paymentMethodDetail": f"50% öňünden: {tmt(row.payable)}" if half else row.method,
        "amountTmt": money(row.amount),
        "amountSubLabel": f"Tölenmeli: {tmt(row.payable)}" if half else "",
        "dueDate": "",
        "statusLabel": label,
        "statusTone": tone,
        "paymentTab": tab,
        # The app draws three steps; a refused invoice stays at Baslyk
        "approvalStage": "boss" if row.stage == Stage.REJECTED else row.stage,
        "attachmentFileName": row.file_name,
        "attachmentSizeText": file_size(row.file),
        "attachmentUrl": f"/procurement/payments/{row.code}/file" if row.file else None,
        "payableTmt": money(row.payable),
        "decisionNote": row.decision_note,
    }
    if row.reminded_at:
        payload["reminderSentAt"] = short_time(row.reminded_at)
    return payload


def left_to_pay(order: PurchaseOrder) -> Decimal:
    used = sum(
        (p.payable for p in order.payments.exclude(stage=Stage.REJECTED)), Decimal(0)
    )
    return order.total - used


def tell_accountants(author: Staff, row: PurchasePayment) -> None:
    notify(
        people_with(Panel.BUHGALTER, author),
        Kind.APPROVAL,
        f"Tölenmeli faktura #{row.code}",
        f"{row.order.supplier_name}, {tmt(row.payable)}",
        row.code,
    )


class PaymentInput(serializers.Serializer):
    poCode = serializers.CharField(max_length=64)
    supplierName = serializers.CharField(max_length=255, required=False, allow_blank=True)
    amountTmt = positive()
    paymentMethod = serializers.ChoiceField(choices=Method.values, default=Method.BANK)
    fileName = serializers.CharField(max_length=255, required=False, allow_blank=True)
    file = serializers.FileField(required=False)

    def validate_file(self, file):
        if file.size > MAX_FILE:
            raise serializers.ValidationError("Faýl iň köp 10 MB bolmaly.")
        start = file.read(8)
        file.seek(0)
        if not start.startswith((b"%PDF-", b"\xff\xd8\xff", b"\x89PNG\r\n")):
            raise serializers.ValidationError("Diňe PDF, JPG ýa-da PNG faýly.")
        return file


@extend_schema(tags=["App: Purchasing"], responses={200: OpenApiTypes.OBJECT})
class PaymentsView(PurchasingView):
    @extend_schema(
        parameters=[OpenApiParameter(n, OpenApiTypes.STR) for n in ("status", "method")]
    )
    def get(self, request):
        rows, rules = list(payments()[:LISTED]), PurchaseSettings.current()
        payloads = [payment_payload(p) for p in rows]
        paid = [p for p in rows if p.paid_at and p.paid_at >= start_of_month()]
        waiting = [p for p in rows if p.stage in (Stage.BOSS, Stage.ACCOUNTANT)]
        advances = [p for p in waiting if p.method == Method.ADVANCE]
        shown, query = payloads, request.query_params
        if (tab := query.get("status")) and tab != "all":
            shown = [p for p in shown if p["paymentTab"] == tab]
        if (method := query.get("method")) and method != "all":
            shown = [p for p in shown if p["paymentMethod"] == method]
        open_orders = [
            (o, left_to_pay(o)) for o in orders().filter(status__in=DONE)[:LISTED]
        ]
        count = lambda name: sum(p["paymentTab"] == name for p in payloads)
        return Response(
            {
                "kpi": {
                    "totalPaidTmt": money(sum(p.payable for p in paid)),
                    "totalPaidSub": f"Şu aý {len(paid)} faktura",
                    "pendingApprovalTmt": money(sum(p.payable for p in waiting)),
                    "pendingApprovalSub": f"{len(waiting)} faktura",
                    "advancePaymentTmt": money(sum(p.payable for p in advances)),
                    "advancePaymentSub": f"{len(advances)} awans",
                    "dueSoonCount": 0,  # invoices have no due date in the app
                    "dueSoonSub": "",
                },
                "tabCounts": {
                    "all": len(rows),
                    **{name: count(name) for name in ("approval", "paid", "pending")},
                },
                "maxOrderLimitTmt": money(rules.max_order_limit),
                "quickUploadPoOptions": [
                    {
                        "poCode": f"#{o.code}",
                        "supplierName": o.supplier_name,
                        "amountTmt": money(left),
                        "label": f"#{o.code} — {o.supplier_name} ({tmt(left)})",
                    }
                    for o, left in open_orders
                    if left > 0
                ],
                "payments": shown,
            }
        )


@extend_schema(tags=["App: Purchasing"], responses={201: OpenApiTypes.OBJECT})
class PaymentUploadView(PurchasingView):
    """
    JSON, or `multipart/form-data` with the real `file`. An invoice within the approved
    order goes to the accountant; anything above it goes to Baslyk first.
    """

    @extend_schema(request=PaymentInput)
    @transaction.atomic
    def post(self, request):
        data = self.read(PaymentInput)
        try:
            order = lock(PurchaseOrder, data["poCode"])
        except Http404:
            raise serializers.ValidationError({"poCode": "Beýle sargyt ýok."})
        if order.status not in DONE:
            raise WrongStep(f"#{order.code} entek tassyklanmady.")
        row = PurchasePayment(
            created_by=request.user,
            order=order,
            amount=data["amountTmt"],
            method=data["paymentMethod"],
            file_name=(data["file"].name if data.get("file") else data.get("fileName", ""))[:255],
            file=data.get("file") or "",
        )
        fits = row.payable <= left_to_pay(order)
        row.stage = Stage.ACCOUNTANT if fits else Stage.BOSS
        row.save()
        if not fits:
            send_to_bosses(
                request.user,
                f"#{row.code}: {order.supplier_name}, {tmt(row.payable)}. Bu möçber #{order.code} "
                "sargydynyň tassyklanan bahasyndan ýokary. Tassyklamaňyz gerek.",
            )
        else:
            tell_accountants(request.user, row)
        where = "buhgaltere" if fits else "Başlyga"
        return Response(
            {
                "success": True,
                "message": f"#{row.code} {where} iberildi",
                "payment": payment_payload(payments().get(pk=row.pk)),
            },
            status=status.HTTP_201_CREATED,
        )


class PaymentFileView(AppView):
    """The invoice itself: for purchasing, the accountant and Baslyk."""

    @extend_schema(tags=["App: Purchasing"], responses={200: OpenApiTypes.BINARY})
    def get(self, request, pk: str):
        if not {Panel.UPJUNCILIK, Panel.BUHGALTER}.intersection(request.user.get_panels()):
            self.permission_denied(request)
        row = get_object_or_404(PurchasePayment, by_code("HF", pk))
        if not row.file:
            raise Http404
        try:
            response = FileResponse(row.file.open("rb"), as_attachment=True, filename=row.file_name)
        except FileNotFoundError:
            raise Http404
        response["Cache-Control"] = "private, no-store"
        response["X-Content-Type-Options"] = "nosniff"
        return response


@extend_schema(tags=["App: Purchasing"], responses={200: OpenApiTypes.OBJECT})
class RemindView(PurchasingView):
    @extend_schema(request=None)
    @transaction.atomic
    def post(self, request, pk: str):
        row = lock(PurchasePayment, pk)
        text = f"Ýatlatma: #{row.code}, {row.order.supplier_name}, {tmt(row.payable)}."
        if row.stage == Stage.BOSS:
            send_to_bosses(request.user, text)
            who = "Başlyga"
        elif row.stage == Stage.ACCOUNTANT:
            accountants = people_with(Panel.BUHGALTER, request.user)
            if not accountants:
                raise serializers.ValidationError({"detail": "Işjeň buhgalter ýok."})
            for person in accountants:
                send_direct(request.user, person, text)
            who = "Buhgaltere"
        else:
            raise WrongStep(f"#{row.code} garaşmaýar.")
        row.reminded_at = timezone.now()
        row.save(update_fields=["reminded_at"])
        return Response(
            {
                "success": True,
                "message": f"{who} çatda ýatladyldy",
                "paymentId": row.code,
                "sentAt": short_time(row.reminded_at),
            }
        )


# ---------------------------------------------------------------- receiving


def acts():
    return ReceivingAct.objects.select_related("order", "created_by", "handed_by")


def act_payload(row: ReceivingAct) -> dict:
    short, handed = bool(row.shortage_reason), row.handed_at is not None
    if short:
        label, tone, tab = "⚠ Tapawut bar", "red", "discrepancy"
    elif handed:
        label, tone, tab = "✓ Sklada alndy", "green", "received"
    else:
        label, tone, tab = "Kabul edilýär", "yellow", "receiving"
    ordered = row.order.quantity_text
    return {
        "id": row.code,
        "actCode": f"#{row.code}",
        "poCode": f"#{row.order.code}",
        "supplierName": row.order.supplier_name,
        "productShort": row.product,
        "productFull": row.order.material,
        "receivedQtyText": row.quantity_text,
        "verifiedQtyDetail": f"{row.quantity_text} (Sargytda: {ordered})" if ordered
        else row.quantity_text,
        "warehouseKeeperName": display_name(row.handed_by) if row.handed_by else "",
        "warehouseShortLabel": row.warehouse,
        "warehouseFullLabel": row.warehouse,
        "receivedAtLabel": short_time(row.created_at),
        "statusLabel": label,
        "statusTone": tone,
        "receivingTab": tab,
        "conditionText": f"⚠ {row.shortage_reason}: {row.shortage_text}" if short else "",
        "conditionOk": not short,
        "documentStatusText": f"Kabul eden: {display_name(row.handed_by)}" if handed else "",
        "attachmentFileName": "",
        "attachmentSizeText": "",
        "qtyCheckSummary": f"Geldi: {row.quantity_text}. Sargytda: {ordered}",
        "qualityCheckSummary": row.shortage_note or row.quality_note,
        "handoverConfirmed": handed,
    }


class ActInput(serializers.Serializer):
    poCode = serializers.CharField(max_length=64)
    supplierName = serializers.CharField(max_length=255, required=False, allow_blank=True)
    productShort = serializers.CharField(max_length=255)
    receivedQtyText = serializers.CharField(max_length=100)
    warehouseShortLabel = serializers.CharField(max_length=100, default=MAIN_WAREHOUSE)
    qualityNote = serializers.CharField(max_length=2000, required=False, allow_blank=True)

    def validate_receivedQtyText(self, value):
        number = first_number(value)
        if number is None or not 0 < number < 10**9:
            raise serializers.ValidationError("Mukdary san bilen ýazyň: 60 list")
        return value


@extend_schema(tags=["App: Purchasing"], responses={200: OpenApiTypes.OBJECT})
class ReceivingView(SharedView):
    @extend_schema(
        parameters=[OpenApiParameter(n, OpenApiTypes.STR) for n in ("status", "warehouse")]
    )
    def get(self, request):
        rows = list(acts()[:LISTED])
        payloads = [act_payload(a) for a in rows]
        count = lambda name: sum(p["receivingTab"] == name for p in payloads)
        month = [a for a in rows if a.created_at >= start_of_month()]
        good = sum(not a.shortage_reason for a in month)
        shown = payloads
        if (tab := request.query_params.get("status")) and tab != "all":
            shown = [p for p in shown if p["receivingTab"] == tab]
        if (warehouse := request.query_params.get("warehouse")) and warehouse != "all":
            shown = [p for p in shown if p["warehouseShortLabel"] == warehouse]
        return Response(
            {
                "kpi": {
                    "receivedBatchesCount": len(month),
                    "receivedBatchesSub": "Şu aý",
                    "receivingTodayCount": sum(a.created_at >= start_of_day() for a in rows),
                    "receivingTodaySub": f"{count('receiving')} sany tabşyrylmaly",
                    "accuracyHeadline": f"{round(100 * good / len(month))}% gabat geldi"
                    if month else "",
                    "accuracySub": f"{len(month) - good} tapawut akty",
                    "warehouseTitle": MAIN_WAREHOUSE,
                    "warehouseSub": "",
                },
                "tabCounts": {
                    "all": len(rows),
                    **{name: count(name) for name in ("receiving", "received", "discrepancy")},
                },
                "warehouses": sorted({MAIN_WAREHOUSE, *(a.warehouse for a in rows if a.warehouse)}),
                "items": shown,
            }
        )

    @extend_schema(request=ActInput, responses={201: OpenApiTypes.OBJECT})
    @transaction.atomic
    def post(self, request):
        data = self.read(ActInput)
        try:
            order = lock(PurchaseOrder, data["poCode"])
        except Http404:
            raise serializers.ValidationError({"poCode": "Beýle sargyt ýok."})
        if order.status not in DONE:
            raise WrongStep(f"#{order.code} entek tassyklanmady.")
        row = ReceivingAct.objects.create(
            created_by=request.user,
            order=order,
            product=data["productShort"],
            quantity=first_number(data["receivedQtyText"]),
            quantity_text=data["receivedQtyText"],
            warehouse=data["warehouseShortLabel"],
            quality_note=data.get("qualityNote", ""),
        )
        return Response(
            {"success": True, "message": f"#{row.code} döredildi", "item": act_payload(row)},
            status=status.HTTP_201_CREATED,
        )


@extend_schema(tags=["App: Purchasing"], responses={200: OpenApiTypes.OBJECT})
class HandoverView(SharedView):
    """The goods are in the warehouse. The Tiger operator gets them as a goods receipt."""

    @extend_schema(request=None)
    @transaction.atomic
    def post(self, request, pk: str):
        row = lock(ReceivingAct, pk)
        if row.handed_at:
            raise WrongStep(f"#{row.code} eýýäm sklada tabşyryldy.")
        order = PurchaseOrder.objects.select_for_update().get(pk=row.order_id)
        asked = list(order.requests.all())
        now = timezone.now()
        row.movement = StockMovement.objects.create(
            is_inbound=True,
            # Only a single request tells which product this is
            item_code=asked[0].sku if len(asked) == 1 else "",
            item_name=row.product,
            quantity=row.quantity,
            source=order.supplier_name,
            zone=row.warehouse,
            waybill_no=row.code,
            created_by=request.user,
        )
        row.handed_at, row.handed_by = now, request.user
        row.save()
        if order.status != OrderStatus.ARRIVED:
            order.status, order.arrived_at = OrderStatus.ARRIVED, now
            order.save(update_fields=["status", "arrived_at"])
        return Response(
            {
                "success": True,
                "message": f"#{row.code} sklada tabşyryldy. Galyndy Logo Tiger-a girizilenden "
                "soň artar.",
                "actId": row.code,
            }
        )


class ShortageInput(serializers.Serializer):
    shortageQtyText = serializers.CharField(max_length=100)
    reasonType = serializers.ChoiceField(
        choices=("Kem geldi", "Şikesli / Zeperli", "Nädogry haryt")
    )
    notes = serializers.CharField(max_length=2000, required=False, allow_blank=True)


@extend_schema(tags=["App: Purchasing"], responses={201: OpenApiTypes.OBJECT})
class ShortageView(SharedView):
    """Only before the handover: afterwards the quantity is already with the operator."""

    @extend_schema(request=ShortageInput)
    @transaction.atomic
    def post(self, request, pk: str):
        data, row = self.read(ShortageInput), lock(ReceivingAct, pk)
        if row.handed_at:
            raise WrongStep(f"#{row.code} eýýäm sklada tabşyryldy.")
        row.shortage_text = data["shortageQtyText"]
        row.shortage_reason = data["reasonType"]
        row.shortage_note = data.get("notes", "")
        row.save()
        return Response(
            {
                "success": True,
                "message": f"#{row.code} tapawut akty ýazyldy. Üpjünçä özüňiz habar beriň.",
                "item": act_payload(row),
            },
            status=status.HTTP_201_CREATED,
        )


# ---------------------------------------------------------------- home, settings, chat


@extend_schema(tags=["App: Purchasing"], responses={200: OpenApiTypes.OBJECT})
class DashboardView(PurchasingView):
    def get(self, request):
        rules, phones = PurchaseSettings.current(), supplier_phones()
        rows = [order_payload(o, rules, phones) for o in orders()[:LISTED]]
        new = list(requests().filter(order=None)[:LISTED])
        urgent = [r for r in new if r.urgency == Urgency.URGENT]
        paid = PurchasePayment.objects.filter(paid_at__gte=start_of_month())
        spent = sum(p.payable for p in paid)
        active = [r for r in rows if r["orderListTab"] != "arrived"]
        moving = sum(r["orderListTab"] == "in_transit" for r in active)
        return Response(
            {
                "kpi": {
                    "requestsCount": len(new),
                    "requestsSub": f"{len(urgent)} gyssagly",
                    "activeOrdersCount": len(active),
                    "activeOrdersSub": f"Ýolda ({moving}), taýýarlanýar ({len(active) - moving})",
                    "monthlySpendTmt": money(spent),
                    "monthlyBudgetTmt": 0,  # nobody has set a budget
                    "budgetPct": 0,
                    "activeSuppliersCount": len(phones),
                    "activeSuppliersSub": "",
                },
                "tabCounts": {
                    tab: sum(tab in r["tabCategories"] for r in rows)
                    for tab in ("all", "requests", "quotes", "payments")
                },
                "orders": rows,
                "urgentRequests": [
                    {
                        "id": r.code,
                        "requestCode": f"#{r.code}",
                        "productName": r.product,
                        "remainingText": f"Galdy: {money(r.stock_then)} {r.stock_unit}".strip()
                        if r.stock_then is not None else r.quantity_text,
                        "badgeText": r.urgency,
                        "rfqSent": False,
                    }
                    for r in urgent
                ],
            }
        )


class PurchaseSettingsInput(serializers.Serializer):
    maxOrderLimitTmt = serializers.DecimalField(
        max_digits=14, decimal_places=2, min_value=Decimal(0), required=False
    )
    minQuotesRequired = serializers.IntegerField(min_value=1, max_value=20, required=False)
    priceCheckIntervalDays = serializers.IntegerField(min_value=1, max_value=365, required=False)
    mergeRequestsWindow = serializers.ChoiceField(
        choices=("12h", "24h", "48h", "manual"), required=False
    )
    urgentAlertRule = serializers.ChoiceField(
        choices=("below_limit", "zero_only", "daily_digest"), required=False
    )


def settings_payload(rules: PurchaseSettings, staff: Staff) -> dict:
    return {
        "maxOrderLimitTmt": money(rules.max_order_limit),
        "minQuotesRequired": rules.min_quotes,
        "priceCheckIntervalDays": rules.price_check_days,
        "mergeRequestsWindow": rules.merge_window,
        "urgentAlertRule": rules.urgent_rule,
        # Nothing stands behind these switches
        **dict.fromkeys(
            ("notifyWhatsappOnRequest", "autoGeneratePoPdf", "autoRouteInvoiceToFinanceBoss",
             "twoFactorWhatsapp", "autoSyncStockHourly", "notifyOnSupplierQuote"), False,
        ),
        "lastLoginText": short_time(staff.last_seen),
        "erpSystemLabel": "Logo Tiger (diňe okamak)",
        "mainWarehouseLabel": MAIN_WAREHOUSE,
    }


@extend_schema(tags=["App: Purchasing"], responses={200: OpenApiTypes.OBJECT})
class SettingsView(PurchasingView):
    """One set for the company. The page sends the whole form, so an unchanged limit is fine."""

    def get(self, request):
        rules = PurchaseSettings.current()
        return Response(
            {
                "settings": settings_payload(rules, request.user),
                "updatedAt": short_time(rules.updated_at),
                "canChangeLimit": request.user.is_baslyk,
            }
        )

    @extend_schema(request=PurchaseSettingsInput)
    @transaction.atomic
    def patch(self, request):
        data = self.read(PurchaseSettingsInput)
        PurchaseSettings.current()
        rules = PurchaseSettings.objects.select_for_update().get(pk=1)
        limit = data.get("maxOrderLimitTmt", rules.max_order_limit)
        if limit != rules.max_order_limit and not request.user.is_baslyk:
            raise PermissionDenied("Tassyklama çägini diňe Başlyk üýtgedip biler.")
        rules.max_order_limit = limit
        rules.min_quotes = data.get("minQuotesRequired", rules.min_quotes)
        rules.price_check_days = data.get("priceCheckIntervalDays", rules.price_check_days)
        rules.merge_window = data.get("mergeRequestsWindow", rules.merge_window)
        rules.urgent_rule = data.get("urgentAlertRule", rules.urgent_rule)
        rules.updated_by = request.user
        rules.save()
        return Response(
            {
                "success": True,
                "message": "Sazlamalar ýatda saklandy",
                "settings": settings_payload(rules, request.user),
                "updatedAt": short_time(rules.updated_at),
            }
        )


@extend_schema(tags=["App: Purchasing"], responses={200: OpenApiTypes.OBJECT})
class IntegrationTestView(PurchasingView):
    write_access = ()

    @extend_schema(request=None)
    def post(self, request):
        latency = tiger_latency_ms()
        return Response(
            {
                "success": True,
                "message": f"Logo Tiger jogap berýär ({latency} ms), diňe okamak.",
                "erpStatus": "Jogap berýär",
                "warehouseStatus": "Logo Tiger arkaly",
                "latencyMs": latency,
                "checkedAt": short_time(timezone.now()),
            }
        )


class ChatInput(serializers.Serializer):
    recipientName = serializers.CharField(max_length=300)
    contextRef = serializers.CharField(max_length=255, required=False, allow_blank=True)
    message = serializers.CharField(max_length=3000)


@extend_schema(tags=["App: Purchasing"], responses={201: OpenApiTypes.OBJECT})
class ChatSendView(PurchasingView):
    """A direct message in the team chat. The app names the person, so the name must be exact."""

    write_access = ()

    @extend_schema(request=ChatInput)
    @transaction.atomic
    def post(self, request):
        data = self.read(ChatInput)
        name = data["recipientName"].strip().casefold()
        found = [
            p for p in Staff.objects.filter(is_active=True).exclude(pk=request.user.pk)
            if name in (display_name(p).casefold(), short_name(display_name(p)).casefold())
        ]
        if len(found) != 1:
            reason = "Beýle işgär tapylmady" if not found else "Şeýle atly birnäçe işgär bar"
            raise serializers.ValidationError(
                {"recipientName": f"{reason}: {data['recipientName']}. Çaty ulanyň."}
            )
        context = data.get("contextRef")
        text = f"{context}: {data['message']}" if context else data["message"]
        message = send_direct(request.user, found[0], text)
        return Response(
            {
                "success": True,
                "message": f"{display_name(found[0])}: habar ugradyldy",
                "sentAt": short_time(message.created_at),
            },
            status=status.HTTP_201_CREATED,
        )


# ---------------------------------------------------------------- decisions


class PurchaseNoteInput(serializers.Serializer):
    note = serializers.CharField(max_length=2000, allow_blank=True, default="")


class ReasonInput(serializers.Serializer):
    note = serializers.CharField(max_length=2000)


@extend_schema(tags=["App: Başlyk"], responses={200: OpenApiTypes.OBJECT})
class BossPurchasesView(AppView):
    """Supplier invoices above their order. The orders themselves are in boss/purchase-orders."""

    permission_classes = (IsBaslyk,)

    def get(self, request):
        bills = payments().filter(stage=Stage.BOSS).order_by("created_at")
        return Response({"payments": [payment_payload(p) for p in bills]})


def tell_author(author: Staff, person: Staff, text: str) -> None:
    if person.is_active and person.pk != author.pk:
        create_directive(author, [person], display_name(person), panel_title(person), text)


def approval_item(order: PurchaseOrder, phones: dict) -> dict:
    """The app's `PurchaseApprovalItem`."""
    requests = list(order.requests.all())
    asked, quotes = (requests[0] if requests else order).created_by, quote_rows(order)
    return {
        "id": order.code,
        "poCode": f"#{order.code}",
        "orderDate": timezone.localtime(order.created_at).strftime("%d.%m.%Y"),
        "requestCode": " + ".join(f"#{r.code}" for r in requests),
        "materialName": order.material,
        "quantityText": order.quantity_text,
        "supplierName": order.supplier_name,
        "supplierPhone": format_phone(phones.get(order.supplier_name, "")),
        "totalPriceTmt": money(order.total),
        "paymentMethodLabel": order.payment_method,
        "requestedBy": f"{display_name(asked)} ({panel_title(asked)})",
        "expectedDeliveryText": next((q["deliveryDays"] for q in quotes if q["isRecommended"]), ""),
        "quotes": quotes,
        "stage": approval_stage(order),
        "note": order.decision_note,
        "changedLabel": changed_text(order),
    }


class DecisionInput(serializers.Serializer):
    decision = serializers.CharField()
    reason = serializers.CharField(max_length=2000, required=False, allow_blank=True)


class ApprovalsBase(AppView):
    """`waits` is the status this person decides on; `yes` and `no` are the app's words."""

    waits = yes = no = ""

    def visible(self):
        raise NotImplementedError

    def get(self, request):
        phones = supplier_phones()
        rows = sorted(
            self.visible()[:LISTED], key=lambda o: o.status != self.waits
        )  # what waits comes first, otherwise the newest
        return Response(
            {
                "pendingCount": sum(o.status == self.waits for o in rows),
                "items": [approval_item(o, phones) for o in rows],
            }
        )


class BossApprovals(ApprovalsBase):
    permission_classes = (IsBaslyk,)
    waits, yes, no = OrderStatus.WAITING, "approve", "reject"

    def visible(self):
        return orders().exclude(status=OrderStatus.DRAFT, sent_back="")

    def accept(self, order: PurchaseOrder, staff: Staff) -> str:
        order.status = OrderStatus.DIRECTOR
        order.approved_at, order.approved_by = order.decided_at, staff
        notify(
            people_with(Panel.KOMMERSIYA_DIR, staff),
            Kind.APPROVAL,
            f"Satyn alyş sargydy #{order.code}",
            f"Başlyk tassyklady: {order.material}, {tmt(order.total)}",
            order.code,
        )
        return "tassyklandy we kommersiýa direktoryna geçdi"

    def refuse(self, order: PurchaseOrder) -> str:
        order.sent_back = "boss_rejected"
        return "ret edildi"


class DirectorApprovals(ApprovalsBase):
    permission_classes = (PanelAccess,)
    panel = Panel.KOMMERSIYA_DIR
    waits, yes, no = OrderStatus.DIRECTOR, "accept", "return"

    def visible(self):
        return orders().filter(
            Q(status__in=(OrderStatus.DIRECTOR, *DONE)) | Q(sent_back="commercial_returned")
        )

    def accept(self, order: PurchaseOrder, staff: Staff) -> str:
        order.status, order.accepted_by = OrderStatus.APPROVED, staff
        tell = [order.created_by] if order.created_by_id != staff.pk else []
        notify(
            tell, Kind.APPROVAL, f"#{order.code} tassyklandy",
            f"{order.material}: üpjünçä sargyt edip bilersiňiz", order.code,
        )
        return "işe alyndy"

    def refuse(self, order: PurchaseOrder) -> str:
        order.sent_back = "commercial_returned"
        return "yzyna gaýtaryldy"


@extend_schema(tags=["App: Başlyk"], responses={200: OpenApiTypes.OBJECT})
class BossOrdersView(BossApprovals):
    """Every order that was ever sent; `pendingCount` counts those waiting for Baslyk."""


@extend_schema(tags=["App: Commercial"], responses={200: OpenApiTypes.OBJECT})
class DirectorOrdersView(DirectorApprovals):
    """Orders Baslyk has approved. Baslyk may also decide here when there is no director."""


class DecideMixin:
    http_method_names = ["post", "options"]

    @extend_schema(request=DecisionInput)
    @transaction.atomic
    def post(self, request, pk: str):
        data = self.read(DecisionInput)
        decision, reason = data["decision"], (data.get("reason") or "").strip()
        if decision not in (self.yes, self.no):
            raise serializers.ValidationError({"decision": f"{self.yes} ýa-da {self.no}."})
        if decision == self.no and not reason:
            raise serializers.ValidationError({"reason": "Sebäbini ýazyň."})
        order = lock(PurchaseOrder, pk)
        if order.status != self.waits:
            raise WrongStep(f"#{order.code} eýýäm çözüldi: {approval_text(order)}.")
        order.decided_at, order.decision_note = timezone.now(), reason
        if decision == self.yes:
            result = self.accept(order, request.user)
        else:
            order.status = OrderStatus.DRAFT
            result = self.refuse(order)
            tell_author(request.user, order.created_by, f"#{order.code} {result}: {reason}")
        order.save()
        return Response({"success": True, "message": f"#{order.code} {result}"})


@extend_schema(tags=["App: Başlyk"], responses={200: OpenApiTypes.OBJECT})
class BossDecisionView(DecideMixin, BossApprovals):
    """`{"decision": "approve" | "reject", "reason"}`"""


@extend_schema(tags=["App: Commercial"], responses={200: OpenApiTypes.OBJECT})
class DirectorDecisionView(DecideMixin, DirectorApprovals):
    """`{"decision": "accept" | "return", "reason"}`"""


@extend_schema(tags=["App: Başlyk"], responses={200: OpenApiTypes.OBJECT})
class BossPaymentView(AppView):
    """`approve` sends the invoice to the accountant; `reject` closes it."""

    permission_classes = (IsBaslyk,)

    @extend_schema(request=PurchaseNoteInput)
    @transaction.atomic
    def post(self, request, pk: str, action: str):
        if action not in ("approve", "reject"):
            raise Http404
        approve = action == "approve"
        note = self.read(PurchaseNoteInput if approve else ReasonInput)["note"]
        row = lock(PurchasePayment, pk)
        if row.stage != Stage.BOSS:
            raise WrongStep(f"#{row.code} Başlykda garaşmaýar.")
        row.stage = Stage.ACCOUNTANT if approve else Stage.REJECTED
        row.decided_by, row.decision_note = request.user, note
        row.save()
        if approve:
            tell_accountants(request.user, row)
        else:
            tell_author(request.user, row.created_by, f"#{row.code} ret edildi: {note}")
        return Response(
            {
                "success": True,
                "message": f"#{row.code} " + ("buhgaltere geçdi" if approve else "ret edildi"),
                "payment": payment_payload(row),
            }
        )


class AccountantBills(AppView):
    permission_classes = (PanelAccess,)
    panel = Panel.BUHGALTER
    read_access = (AccessKey.CASH_REGISTER,)


@extend_schema(tags=["App: Accountant"], responses={200: OpenApiTypes.OBJECT})
class BillsView(AccountantBills):
    """Supplier invoices the accountant has to pay, oldest first."""

    def get(self, request):
        rows = payments().filter(stage=Stage.ACCOUNTANT).order_by("created_at")
        return Response([payment_payload(p) for p in rows[:LISTED]])


class PayInput(serializers.Serializer):
    accountLabel = serializers.CharField(max_length=255, required=False, allow_blank=True)


@extend_schema(tags=["App: Accountant"], responses={200: OpenApiTypes.OBJECT})
class BillPayView(AccountantBills):
    """Records the payment as an expense, which the Tiger operator then enters."""

    @extend_schema(request=PayInput)
    @transaction.atomic
    def post(self, request, pk: str):
        account = self.read(PayInput).get("accountLabel", "")
        row = lock(PurchasePayment, pk)
        if row.stage != Stage.ACCOUNTANT:
            raise WrongStep(f"#{row.code} tölege garaşmaýar.")
        row.finance_entry = FinanceEntry.objects.create(
            kind=FinanceEntry.Kind.EXPENSE,
            amount=row.payable,
            category="Materiallar",
            counterparty=row.order.supplier_name,
            account=account,
            payment_type=row.method,
            description=f"#{row.code}, sargyt #{row.order.code}: {row.order.material}"[:2000],
            created_by=request.user,
        )
        row.stage, row.paid_by, row.paid_at = Stage.PAID, request.user, timezone.now()
        row.save()
        return Response(
            {
                "success": True,
                "message": f"#{row.code}: {tmt(row.payable)} tölendi diýip ýazyldy "
                f"({row.finance_entry.code})",
                "payment": payment_payload(row),
            }
        )
