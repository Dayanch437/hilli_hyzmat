"""
Commercial director panel. Figures come from Logo Tiger; prices, customers and contracts
made here wait for the Tiger operator. Cost and profit need the accountingPayroll switch.
"""

import re
from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from django.db.models import Count
from django.http import Http404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from api.v1.common.permissions import has_access
from crm.enums import CustomerKind, DecisionStatus, LeadSource, OrderStatus
from crm.models import (
    Contract,
    Customer,
    DiscountRequest,
    FinanceEntry,
    ItemPolicy,
    Lead,
    Order,
    PriceChange,
    StockMovement,
)
from hr.enums import Status
from hr.models import Task
from tiger.client import TigerConnectionError
from tiger.services import (
    get_customers,
    get_invoice_totals,
    get_item_costs,
    get_product,
    get_products,
    get_sales_by_category,
    get_sales_dashboard,
    get_sales_documents,
)
from users.enums import AccessKey, Panel, Roles
from users.models import Staff
from users.phones import format_phone, normalize_phone

from .auth import display_name
from .chat import send_to_bosses
from .checks import tiger_latency_ms
from .common import AppView, PanelAccess, money, short_time
from .directives import create_directive, panel_title
from .discounts import (
    DIRECTOR_LIMIT,
    decide_discount,
    decide_price,
    director_limit,
    item_limits,
    set_price,
)
from .orders import PAID_STATUSES, discounted
from .seller import INVENTORY_LIMIT, start_of_day
from .sellers import (
    Seller,
    find_seller,
    list_sellers,
    month_days,
    month_label,
    read_month,
    recent_months,
    set_plan,
    sold_today,
    this_month,
)
from .stock import category_key

CATEGORIES = {
    "sofas": ("Diwanlar", "sofa"),
    "bedroom": ("Ýatylýan otag", "bed"),
    "kitchen": ("Aşhana", "table"),
    "cabinets": ("Şkaflar", "cabinet"),
}
COLORS = ("#991B1B", "#22C55E", "#3B82F6", "#10B981")
GOOD, LEADING = 90, 95  # the app's own limits for its plan colours
COSTED_ENOUGH = 0.9  # Tiger fills costs in later; below this share profit means nothing
CATEGORY_ROWS = 8
CUSTOMER_ROWS = 500
DOCUMENTS = 100
IN_TIGER, NOT_IN_TIGER = "Geçirildi", "Garaşýar"
SPECIAL_KINDS = (CustomerKind.VIP, CustomerKind.CORPORATE)


def tmt(value) -> str:
    return f"{round(float(value)):,}".replace(",", " ") + " TMT"


def percent(part, total) -> float:
    return round(100 * float(part) / float(total), 1) if total else 0


def change(now: float, before: float) -> str:
    return f"{100 * (now - before) / before:+.1f}% öňki aýdan" if before else ""


def full_date(iso: str | None) -> str:
    return ".".join(reversed(iso.split("-"))) if iso else ""


class CommercialView(AppView):
    permission_classes = (PanelAccess,)
    panel = Panel.KOMMERSIYA_DIR
    read_access = (AccessKey.SALES_ORDERS,)

    @property
    def sees_profit(self) -> bool:
        return has_access(self.request.user, AccessKey.ACCOUNTING_PAYROLL)


class PriceDecisionView(CommercialView):
    write_access = (AccessKey.CREATE_EDIT, AccessKey.PRICES_DISCOUNTS)


# ---------------------------------------------------------------- shared figures


def month_sales(month) -> dict:
    return get_sales_dashboard(*month_days(month))["summary"]


def order_payload(order: Order) -> dict:
    waiting = order.status == OrderStatus.PENDING_PAYMENT
    loading = order.status in (OrderStatus.PREPARED, OrderStatus.LOADED, OrderStatus.ON_WAY)
    return {
        "id": str(order.pk),
        "orderCode": order.code,
        "customerName": order.customer_name,
        "sellerName": display_name(order.seller),
        "amountText": tmt(order.amount),
        "logoTigerStatus": IN_TIGER if order.tiger_entered_at else NOT_IN_TIGER,
        "status": "Töleg garaşýar" if waiting else "Ýüklenýär" if loading else "Tassyklandy",
        "time": short_time(order.created_at),
    }


def sales_list(month) -> list[dict]:
    """App sales not in Tiger yet, then Tiger's own invoices. No sale appears twice."""
    waiting = (
        Order.objects.filter(tiger_entered_at=None)
        .exclude(status=OrderStatus.REJECTED)
        .select_related("seller")[:DOCUMENTS]
    )
    documents = [
        {
            "id": f"tiger-{row['ref']}",
            "orderCode": row["code"],
            "customerName": row["customer"],
            "sellerName": row["seller"],
            "amountText": tmt(row["amount"]),
            "logoTigerStatus": IN_TIGER,
            "status": "Tassyklandy",
            "time": full_date(row["date"]),
        }
        for row in get_sales_documents(*month_days(month), limit=DOCUMENTS)
    ]
    return [order_payload(order) for order in waiting] + documents


def app_sales(month) -> dict:
    """App sales of a month compared with the invoices the operator named for them."""
    since, until = month_days(month)
    orders = list(
        Order.objects.filter(
            status__in=PAID_STATUSES, paid_at__date__gte=since, paid_at__date__lte=until
        )
    )
    entered = [o for o in orders if o.tiger_entered_at]
    totals = get_invoice_totals([o.tiger_fiche_no for o in entered]) if entered else {}
    wrong = [o for o in entered if abs(float(o.amount) - totals.get(o.tiger_fiche_no, 0)) >= 0.01]
    return {
        "count": len(orders),
        "entered": len(entered),
        "waiting": len(orders) - len(entered),
        "wrong": len(wrong),
        "app_total": float(sum(o.amount for o in orders)),
        "tiger_total": sum(totals.get(o.tiger_fiche_no, 0) for o in entered),
    }


def tiger_status(figures: dict) -> str:
    parts = []
    if figures["waiting"]:
        parts.append(f"{figures['waiting']} satuw girizilmeli")
    if figures["wrong"]:
        parts.append(f"{figures['wrong']} satuwda tapawut bar")
    return ", ".join(parts) or "Ähli satuwlar girizildi"


def pending_discounts():
    return DiscountRequest.objects.filter(status=DecisionStatus.PENDING).select_related("seller")


def pending_prices():
    return PriceChange.objects.filter(status=DecisionStatus.PENDING).select_related("created_by")


def pending_count() -> int:
    return pending_discounts().count() + pending_prices().count()


def approvals() -> list[dict]:
    """Ids carry the kind: d12 is a discount, p5 a price proposed by the Tiger operator."""
    limits, rows = item_limits(), []
    for row in pending_discounts():
        limit = director_limit(row.item_code, limits)
        final = discounted(row.base_price, row.percent) * row.quantity
        note = [row.reason] if row.reason else []
        if row.percent > limit:
            note.append(f"{money(limit)}%-den ýokary: diňe Başlyk tassyklap biler.")
        name = display_name(row.seller)
        rows.append(
            (
                row.created_at,
                {
                    "id": f"d{row.pk}",
                    "requesterName": name,
                    "requesterRole": "Satyjy",
                    "title": f"{name} (Satyjy): {row.item_name}, {money(row.percent)}% arzanladyş",
                    "summary": f"{tmt(row.base_price * row.quantity)} ýerine {tmt(final)}"
                    + (f". Müşderi: {row.customer_name}" if row.customer_name else ""),
                    "detailNote": " ".join(note),
                    "secondaryAction": "reject",
                    "status": row.status,
                    "createdAt": short_time(row.created_at),
                },
            )
        )
    for row in pending_prices():
        name = display_name(row.created_by)
        rows.append(
            (
                row.created_at,
                {
                    "id": f"p{row.pk}",
                    "requesterName": name,
                    "requesterRole": "Logo Tiger",
                    "title": f"{name} (Logo Tiger): {row.item_name}, täze baha",
                    "summary": f"{tmt(row.old_price)} ýerine {tmt(row.new_price)}",
                    "detailNote": row.note,
                    "secondaryAction": "reject",
                    "status": row.status,
                    "createdAt": short_time(row.created_at),
                },
            )
        )
    return [row for _, row in sorted(rows, key=lambda pair: pair[0], reverse=True)]


def decide(kind_and_pk: str, staff, approve: bool, note: str = "", kinds="dp") -> str:
    kind, pk = kind_and_pk[:1], kind_and_pk[1:]
    if kind not in tuple(kinds) or not pk.isdecimal():
        raise Http404
    if kind == "d":
        row = decide_discount(int(pk), staff, approve, note)
        return f"{row.code} arzanladyş " + ("tassyklandy" if approve else "ret edildi")
    row = decide_price(int(pk), staff, approve, note)
    if approve:
        return f"{row.code} baha tassyklandy we Logo Tiger operatoryna iberildi"
    return f"{row.code} baha ret edildi"


# ---------------------------------------------------------------- dashboard


def operators() -> list[Staff]:
    return list(
        Staff.objects.filter(is_active=True, roles__name=Roles.OPERATOR_TIGER, roles__is_enabled=True)
        .distinct()
        .order_by("first_name", "username")
    )


def entered_by(since) -> dict[int, int]:
    """How many records each operator typed into Tiger since a moment."""
    counts: dict[int, int] = {}
    for model in (Order, StockMovement, FinanceEntry, PriceChange, Customer, Contract):
        rows = (
            model.objects.filter(tiger_entered_at__gte=since, tiger_entered_by__isnull=False)
            .values("tiger_entered_by")
            .annotate(n=Count("id"))
            .order_by()
        )
        for row in rows:
            counts[row["tiger_entered_by"]] = counts.get(row["tiger_entered_by"], 0) + row["n"]
    return counts


def plan_done(sellers: list[Seller]) -> float:
    """Only sellers with a plan count: others' sales would make it look fulfilled."""
    planned = [s for s in sellers if s.plan]
    return percent(sum(s.achieved for s in planned), sum(s.plan for s in planned))


def average_plan(sellers: list[Seller]) -> float:
    planned = [s.percent for s in sellers if s.plan]
    return round(sum(planned) / len(planned), 1) if planned else 0


def month_start_moment():
    return start_of_day().replace(day=1)


def team(sellers: list[Seller], tiger: dict) -> list[dict]:
    today, rows = sold_today(), []
    for seller in sellers:
        orders, total = today.get(seller.key, (0, 0))
        rows.append(
            {
                "id": seller.id,
                "code": seller.code,
                "name": seller.name,
                "roleTitle": "Satyjy",
                "category": "seller",
                "todayWorkText": f"{orders} sargyt • {tmt(total)}",
                "monthlyProgressText": f"{tmt(seller.achieved)} / {tmt(seller.plan)}"
                if seller.plan
                else f"{tmt(seller.achieved)} (meýilnama ýok)",
                "kpiPercent": seller.percent,
                "status": "Pes KPI" if seller.plan and seller.percent < GOOD else "Işde",
            }
        )
    done_today, done_month = entered_by(start_of_day()), entered_by(month_start_moment())
    for person in operators():
        rows.append(
            {
                "id": str(person.pk),
                "code": f"#{person.pk}",
                "name": display_name(person),
                "roleTitle": "Logo Tiger operatory",
                "category": "logo-tiger",
                "todayWorkText": f"Şu gün {done_today.get(person.pk, 0)} ýazgy",
                "monthlyProgressText": f"Şu aý {done_month.get(person.pk, 0)} ýazgy",
                "kpiPercent": percent(tiger["entered"], tiger["count"]) if tiger["count"] else 100,
                "status": "ERP Aktiw",
            }
        )
    return rows


@extend_schema(tags=["App: Commercial"], responses={200: OpenApiTypes.OBJECT})
class DashboardView(CommercialView):
    def get(self, request):
        month = this_month()
        sales, sellers, tiger = month_sales(month), list_sellers(month), app_sales(month)
        orders = sales_list(month)
        today = full_date(timezone.localdate().isoformat())
        plan = sum(s.plan for s in sellers)
        waiting = approvals()
        fine = not tiger["waiting"] and not tiger["wrong"]
        return Response(
            {
                "kpi": {
                    "monthlySalesTmt": money(sales["net_revenue"]),
                    "monthlyPlanTmt": money(plan),
                    "planCompletionPercent": plan_done(sellers),
                    "activeSellersCount": sum(s.orders > 0 for s in sellers),
                    "totalSellersCount": len(sellers),
                    "averageKpiPercent": average_plan(sellers),
                    "todayOrdersCount": sum(o["time"] == today for o in orders)
                    + Order.objects.filter(created_at__gte=start_of_day(), tiger_entered_at=None)
                    .exclude(status=OrderStatus.REJECTED)
                    .count(),
                    "logoTigerActivePercent": 100,  # Tiger down never gets here: it is a 503
                    "logoTigerInvoicesCount": sales["invoice_count"],
                    "logoTigerErrorsCount": tiger["wrong"],
                    "pendingApprovalsCount": len(waiting),
                },
                "staff": team(sellers, tiger),
                "orders": orders,
                "approvals": waiting,
                "logoTigerSyncBanner": {
                    "synced": fine,
                    "text": f"Logo Tiger: {tiger_status(tiger)}",
                    "lastUpdated": short_time(timezone.now()),
                },
            }
        )


class NoteInput(serializers.Serializer):
    note = serializers.CharField(max_length=2000, required=False, allow_blank=True, default="")


class ApprovalView(PriceDecisionView):
    approve = True
    kinds = "dp"

    @extend_schema(
        tags=["App: Commercial"], request=NoteInput, responses={200: OpenApiTypes.OBJECT}
    )
    @transaction.atomic
    def post(self, request, pk: str):
        note = self.read(NoteInput)["note"]
        message = decide(pk, request.user, self.approve, note, self.kinds)
        return Response({"success": True, "message": message, "pendingCount": pending_count()})


class ApprovalApproveView(ApprovalView):
    pass


class ApprovalRejectView(ApprovalView):
    approve = False


class PriceListApproveView(ApprovalView):
    """Only prices need a decision here; invoices are never approved or refused."""

    kinds = "p"


class PriceListRejectView(PriceListApproveView):
    approve = False


@extend_schema(tags=["App: Commercial"], responses={200: OpenApiTypes.OBJECT})
class TigerCheckView(CommercialView):
    """Refresh, sync and test: prices are always read live, so all three prove Tiger answers."""

    write_access = ()

    @extend_schema(request=None)
    def post(self, request):
        latency, now = tiger_latency_ms(), short_time(timezone.now())
        return Response(
            {
                "success": True,
                "latencyMs": latency,
                "lastUpdated": now,
                "lastCheckTime": now,
                "message": f"Logo Tiger jogap berýär ({latency} ms). Maglumat göni okalýar.",
            }
        )


# ---------------------------------------------------------------- directives and plans


def plan_amount():
    return serializers.DecimalField(
        max_digits=14, decimal_places=2, min_value=Decimal(0), required=False, allow_null=True
    )


class CommercialDirectiveInput(serializers.Serializer):
    recipientId = serializers.CharField(max_length=50)
    title = serializers.CharField(max_length=2000)
    note = serializers.CharField(max_length=2000, required=False, allow_blank=True)
    planTargetTmt = plan_amount()
    dueDate = serializers.DateField(required=False, allow_null=True)


class SellerDirectiveInput(serializers.Serializer):
    title = serializers.CharField(max_length=2000)
    note = serializers.CharField(max_length=2000, required=False, allow_blank=True)
    planTmt = plan_amount()


class TargetInput(serializers.Serializer):
    planTmt = serializers.DecimalField(max_digits=14, decimal_places=2, min_value=Decimal(0))


def direct(author, person: Staff | None, data: dict, seller: Seller | None, plan) -> str:
    """Send a task to one person and, for a seller, set this month's plan."""
    if person is None:
        raise serializers.ValidationError(
            {"detail": "Bu satyjynyň programmada hasaby ýok, görkezme iberip bolmaýar."}
        )
    if person.pk == author.pk:
        raise serializers.ValidationError({"detail": "Özüňize görkezme iberip bilmersiňiz."})
    text = "\n".join(part for part in (data["title"], data.get("note")) if part)
    if plan and seller:
        text += f"\nAýlyk meýilnama: {tmt(plan)}"
        set_plan(seller, this_month(), plan, author)
    deadline = None
    if due := data.get("dueDate"):
        deadline = (start_of_day() + timedelta(days=(due - timezone.localdate()).days)).replace(
            hour=18
        )
        if deadline < timezone.now():
            raise serializers.ValidationError({"dueDate": "Möhlet geçdi."})
    create_directive(
        author, [person], display_name(person), panel_title(person), text, deadline=deadline
    )
    return f"Görkezme iberildi: {display_name(person)}"


@extend_schema(tags=["App: Commercial"], responses={201: OpenApiTypes.OBJECT})
class DirectiveView(CommercialView):
    """Only to the director's own people: sellers and Tiger operators."""

    @extend_schema(request=CommercialDirectiveInput)
    @transaction.atomic
    def post(self, request):
        data = self.read(CommercialDirectiveInput)
        operator = next((p for p in operators() if str(p.pk) == data["recipientId"]), None)
        seller = None
        if operator is None:
            try:
                seller = find_seller(data["recipientId"])
            except Http404:
                raise serializers.ValidationError({"recipientId": "Beýle işgär tapylmady."})
        message = direct(
            request.user, operator or seller.staff, data, seller, data.get("planTargetTmt")
        )
        return Response({"success": True, "message": message}, status=status.HTTP_201_CREATED)


def directive_rows(sellers: list[Seller]) -> list[dict]:
    by_person = {s.staff.pk: s for s in sellers if s.staff}
    tasks = (
        Task.objects.filter(is_directive=True, assigned_to__in=by_person, is_deleted=False)
        .filter(created_by__roles__panel=Panel.KOMMERSIYA_DIR)
        .exclude(status=Status.CANCELLED)
        .prefetch_related("progress")
        .distinct()[:100]
    )
    rows = []
    for task in tasks:
        title, _, note = task.description.partition("\n")
        for progress in task.progress.all():
            if seller := by_person.get(progress.staff_id):
                done = progress.status == Status.COMPLETED
                rows.append(
                    {
                        "id": f"{task.pk}-{progress.staff_id}",
                        "sellerId": seller.id,
                        "sellerName": seller.name,
                        "sellerCode": seller.code,
                        "title": title,
                        "note": note,
                        "createdAt": short_time(task.created_at),
                        "status": "Ýerine ýetirildi" if done else "Aktiw",
                    }
                )
    return rows


def short_name(name: str) -> str:
    first, _, last = name.partition(" ")
    return f"{first} {last[0]}." if last else first


def seller_payload(seller: Seller) -> dict:
    behind = seller.plan and seller.percent < GOOD
    leading = seller.plan and seller.percent >= LEADING
    return {
        "id": seller.id,
        "code": seller.code,
        "levelLabel": "",
        "name": seller.name,
        "shortName": short_name(seller.name),
        "roleTitle": "Satyjy" if seller.staff else "Satyjy (programmada hasaby ýok)",
        "isActiveShift": bool(seller.staff and seller.staff.is_online),
        "planTmt": money(seller.plan),
        "achievedTmt": money(seller.achieved),
        "progressPercent": seller.percent,
        "progressColor": "burgundy" if leading else "yellow" if behind else "green",
        "ordersCount": seller.orders,
        "averageCheckTmt": round(seller.achieved / seller.orders) if seller.orders else 0,
        "kpiPercent": seller.percent,
        "bonusTmt": 0,  # no bonus rules yet
        "status": "Öňdebaryjy" if leading else "Pes KPI" if behind
        else "Ýokary" if seller.plan else "Meýilnama ýok",
    }


def tagged_customers() -> dict[str, Customer]:
    """Customers the director marked, by their Tiger account code."""
    return {c.tiger_fiche_no: c for c in Customer.objects.exclude(tiger_fiche_no="")}


def special_sales(rows: list[dict], tagged: dict[str, Customer]) -> float:
    return sum(
        row["month_sales"]
        for row in rows
        if row["code"] in tagged and tagged[row["code"]].kind in SPECIAL_KINDS
    )


@extend_schema(tags=["App: Commercial"], responses={200: OpenApiTypes.OBJECT})
class SellersView(CommercialView):
    @extend_schema(parameters=[OpenApiParameter("month", OpenApiTypes.STR)])
    def get(self, request):
        month = read_month(request.query_params.get("month"))
        sellers, sales = list_sellers(month), month_sales(month)
        total, plan = sales["net_revenue"], sum(s.plan for s in sellers)
        special = special_sales(get_customers(*month_days(month)), tagged_customers())
        top = sellers[0] if sellers and sellers[0].achieved else None
        return Response(
            {
                "month": f"{month:%Y-%m}",
                "monthLabel": month_label(month),
                "availableMonths": [
                    {"value": f"{m:%Y-%m}", "label": month_label(m)} for m in recent_months()
                ],
                "kpi": {
                    "totalPlanTmt": money(plan),
                    "totalAchievedTmt": money(total),
                    "completionPercent": plan_done(sellers),
                    "activeSellersCount": sum(s.orders > 0 for s in sellers),
                    "totalSellersCount": len(sellers),
                    "avgConversionPercent": 0,  # visits of customers are not counted reliably
                    "totalOrdersCount": sales["invoice_count"],
                    "topSellerShortName": short_name(top.name) if top else "",
                    "topSellerAmountTmt": money(top.achieved) if top else 0,
                    "topSellerPercent": top.percent if top else 0,
                    "totalBonusTmt": 0,
                },
                "sellers": [seller_payload(s) for s in sellers],
                "directives": directive_rows(sellers),
                "channelSummary": {
                    "showroomTmt": money(total - special),
                    "showroomPercent": percent(total - special, total),
                    "corporateVipTmt": money(special),
                    "corporateVipPercent": percent(special, total),
                },
            }
        )


@extend_schema(tags=["App: Commercial"], responses={200: OpenApiTypes.OBJECT})
class SellerTargetView(CommercialView):
    """This month's plan; `?month=2026-11` changes another month's. 0 removes the plan."""

    @extend_schema(
        request=TargetInput, parameters=[OpenApiParameter("month", OpenApiTypes.STR)]
    )
    def patch(self, request, pk: str):
        amount = self.read(TargetInput)["planTmt"]
        month = read_month(request.query_params.get("month"))
        seller = find_seller(pk, month)
        set_plan(seller, month, amount, request.user)
        return Response(
            {
                "success": True,
                "message": f"{seller.name}: {month_label(month)} meýilnamasy {tmt(amount)}",
            }
        )


@extend_schema(tags=["App: Commercial"], responses={201: OpenApiTypes.OBJECT})
class SellerDirectiveView(CommercialView):
    @extend_schema(request=SellerDirectiveInput)
    @transaction.atomic
    def post(self, request, pk: str):
        data, seller = self.read(SellerDirectiveInput), find_seller(pk)
        message = direct(request.user, seller.staff, data, seller, data.get("planTmt"))
        return Response({"success": True, "message": message}, status=status.HTTP_201_CREATED)


# ---------------------------------------------------------------- Tiger operator page


def order_operation(order: Order) -> tuple:
    entered = order.tiger_entered_at
    return (
        entered or order.paid_at,
        {
            **operator_facts(order.tiger_entered_by),
            "id": f"o{order.pk}",
            "docCode": order.tiger_fiche_no or order.code,
            "typeLabel": "Satuw faktura",
            "category": "invoice",
            "summary": f"Sargyt {order.code} • {tmt(order.amount)}",
            "time": short_time(entered or order.paid_at),
            "status": "✓ Geçirildi" if entered else "Garaşylýar",
            "detailTypeLabel": f"Satuw faktura ({order.code})",
            "detailScopeLabel": f"{tmt(order.amount)} • {order.item_name}",
            "databaseLabel": "Logo Tiger",
            "detailStatusLabel": "Logo Tiger-a girizildi" if entered else "Operator girizmeli",
            "isPendingApproval": False,
        },
    )


def price_operation(change: PriceChange) -> tuple:
    entered, pending = change.tiger_entered_at, change.status == DecisionStatus.PENDING
    label, detail = {
        DecisionStatus.PENDING: ("Garaşylýar", "Kommersiýa Dir. tassyklamasy"),
        DecisionStatus.REJECTED: ("Ret edildi", change.decision_note or "Ret edildi"),
        DecisionStatus.APPROVED: ("✓ Tassyklanan", "Operator girizmeli"),
    }[change.status]
    if entered:
        label, detail = "✓ Aktiw", "Logo Tiger-a girizildi"
    moment = entered or change.decided_at or change.created_at
    return (
        moment,
        {
            **operator_facts(change.tiger_entered_by or change.created_by),
            "id": f"p{change.pk}",
            "docCode": change.code,
            "typeLabel": "Täze baha",
            "category": "pricing",
            "summary": f"{change.item_name} • {tmt(change.new_price)}",
            "time": short_time(moment),
            "status": label,
            "detailTypeLabel": f"Täze baha ({change.item_code})",
            "detailScopeLabel": f"{tmt(change.old_price)} ýerine {tmt(change.new_price)}",
            "databaseLabel": "Logo Tiger",
            "detailStatusLabel": detail,
            "isPendingApproval": pending,
        },
    )


def operator_facts(person: Staff | None) -> dict:
    return {
        "operatorName": display_name(person) if person else "",
        "operatorCode": f"#{person.pk}" if person else "",
        "operatorRole": (panel_title(person) or "Logo Tiger operatory") if person else "",
    }


@extend_schema(tags=["App: Commercial"], responses={200: OpenApiTypes.OBJECT})
class TigerOperationsView(CommercialView):
    """What the app has for the operator. Stays readable while Tiger itself is down."""

    def get(self, request):
        orders = Order.objects.filter(status__in=PAID_STATUSES).select_related("tiger_entered_by")
        prices = PriceChange.objects.select_related("tiger_entered_by", "created_by")
        rows = [order_operation(o) for o in orders.order_by("-paid_at")[:DOCUMENTS]]
        rows += [price_operation(p) for p in prices[:DOCUMENTS]]
        rows.sort(key=lambda pair: pair[0], reverse=True)
        operations = [row for _, row in rows]
        try:
            banner = f"Logo Tiger jogap berýär ({tiger_latency_ms()} ms), diňe okamak"
            wrong = app_sales(this_month())["wrong"]
        except TigerConnectionError:
            banner, wrong = "Logo Tiger jogap bermeýär", 0
        done, people = entered_by(month_start_moment()), operators()
        counts = {
            "invoices": orders.count(),
            "pricing": prices.count(),
            "pending": pending_prices().count(),
        }
        return Response(
            {
                "kpi": {
                    "activeOperatorsCount": sum(p.is_online for p in people),
                    "totalOperatorsCount": len(people),
                    "operatorsSubtext": ", ".join(display_name(p) for p in people),
                    "invoicesCount": orders.exclude(tiger_entered_at=None).count(),
                    "updatedSkuCount": prices.exclude(tiger_entered_at=None).count(),
                    "pendingListsCount": counts["pending"],
                    "erpErrorsCount": wrong,
                    "lastCheckTime": short_time(timezone.now()),
                },
                "counts": {"all": counts["invoices"] + counts["pricing"], **counts},
                "apiBannerText": banner,
                "operators": [
                    {
                        "id": str(p.pk),
                        "name": display_name(p),
                        "code": f"#{p.pk}",
                        "specialty": "Logo Tiger operatory",
                        "metricsText": f"Şu aý {done.get(p.pk, 0)} ýazgy",
                    }
                    for p in people
                ],
                "operations": operations,
                "logs": [
                    {
                        "id": f"log-{row['id']}",
                        "time": row["time"],
                        "actor": row["operatorName"] or "Programma",
                        "action": f"{row['docCode']}: {row['summary']}. {row['detailStatusLabel']}",
                        "result": "OK" if row["status"] in ("✓ Geçirildi", "✓ Aktiw") else "INFO",
                    }
                    for row in operations[:50]
                ],
            }
        )


# ---------------------------------------------------------------- prices and discounts


class PriceInput(serializers.Serializer):
    salePriceTmt = serializers.DecimalField(
        max_digits=14, decimal_places=2, min_value=Decimal("0.01")
    )
    maxDiscountPercent = serializers.DecimalField(
        max_digits=5, decimal_places=2, min_value=Decimal(0), max_value=Decimal(99), required=False
    )
    syncLogoTiger = serializers.BooleanField(required=False)


class DecisionInput(NoteInput):
    decision = serializers.ChoiceField(choices=("approve", "reject"))


@extend_schema(tags=["App: Commercial"], responses={200: OpenApiTypes.OBJECT})
class PricingView(CommercialView):
    """`hidden` names the figures this person may not see; their value is then 0."""

    @extend_schema(parameters=[OpenApiParameter("search", OpenApiTypes.STR)])
    def get(self, request):
        month = this_month()
        sales, orders = month_sales(month), sales_list(month)
        search = (request.query_params.get("search") or "").strip() or None
        costs = get_item_costs() if self.sees_profit else {}
        limits, asked = item_limits(), set(pending_discounts().values_list("item_code", flat=True))
        products = [
            self.product(p, costs.get(p["code"], 0), limits, asked)
            for p in get_products(search=search, limit=INVENTORY_LIMIT)
        ]
        requests = [self.discount(r, costs.get(r.item_code, 0)) for r in pending_discounts()]
        margins = [p["marginPercent"] for p in products if p["costTmt"] and p["salePriceTmt"]]
        return Response(
            {
                "kpi": {
                    "monthlySalesTmt": money(sales["net_revenue"]),
                    "ordersCount": sales["invoice_count"],
                    "avgCheckTmt": round(sales["net_revenue"] / sales["invoice_count"])
                    if sales["invoice_count"]
                    else 0,
                    "avgMarginPercent": round(sum(margins) / len(margins), 1) if margins else 0,
                    "marginTrendText": f"{len(margins)} harydyň özüne düşýän bahasy bar"
                    if self.sees_profit
                    else "",
                    "pendingDiscountsCount": len(requests),
                    "activePromosCount": 0,
                    "activePromosSummary": "",
                },
                "hidden": [] if self.sees_profit else ["cost", "margin"],
                "counts": {
                    "allProducts": len(products),
                    "orders": len(orders),
                    "discounts": len(requests),
                    "promos": 0,
                },
                "products": products,
                "orders": orders,
                "discountRequests": requests,
                "promos": [],
            }
        )

    @staticmethod
    def product(product: dict, cost: float, limits: dict, asked: set) -> dict:
        price = product["price"] or 0
        category, picture = CATEGORIES[category_key(product)]
        return {
            "sku": product["code"],
            "name": product["name"],
            "category": category,
            "iconType": picture,
            "costTmt": money(cost),
            "salePriceTmt": money(price),
            "marginPercent": percent(price - cost, price) if cost else 0,
            "maxDiscountPercent": money(limits.get(product["code"], DIRECTOR_LIMIT)),
            "status": "5% Sorag" if product["code"] in asked else "Aktiw",
        }

    @staticmethod
    def discount(row: DiscountRequest, cost: float) -> dict:
        final = discounted(row.base_price, row.percent)
        margin = percent(float(final) - cost, final) if cost else 0
        return {
            "id": f"d{row.pk}",
            "orderCode": row.code,
            "sellerName": display_name(row.seller),
            "sellerRole": "Satyjy",
            "badgeText": f"{money(row.percent)}% arzanladyş",
            "productName": row.item_name + (f" ({row.quantity} sany)" if row.quantity > 1 else ""),
            "sku": row.item_code,
            "basePriceTmt": money(row.base_price * row.quantity),
            "discountPercent": money(row.percent),
            "discountAmountTmt": money((row.base_price - final) * row.quantity),
            "finalPriceTmt": money(final * row.quantity),
            "remainingMarginPercent": margin,
            "marginStatusText": f"{margin}%" if cost else "",
            "status": row.status,
        }


@extend_schema(tags=["App: Commercial"], responses={200: OpenApiTypes.OBJECT})
class DiscountDecisionView(PriceDecisionView):
    @extend_schema(request=DecisionInput)
    @transaction.atomic
    def post(self, request, pk: str):
        data = self.read(DecisionInput)
        message = decide(pk, request.user, data["decision"] == "approve", data["note"], "d")
        return Response({"success": True, "message": message})


@extend_schema(tags=["App: Commercial"], responses={200: OpenApiTypes.OBJECT})
class PriceView(PriceDecisionView):
    """
    The discount limit works at once. A new price goes to the Tiger operator, and sales
    keep the old one until it is entered.
    """

    @extend_schema(request=PriceInput)
    @transaction.atomic
    def patch(self, request, sku: str):
        data, product = self.read(PriceInput), get_product(sku)
        if product is None:
            raise Http404
        done = []
        limit = data.get("maxDiscountPercent")
        current = item_limits().get(product["code"], DIRECTOR_LIMIT)
        if limit is not None and limit != current:
            if limit > DIRECTOR_LIMIT and not request.user.is_baslyk:
                raise PermissionDenied(
                    f"{money(DIRECTOR_LIMIT)}%-den ýokary çägi diňe Başlyk goýup biler."
                )
            ItemPolicy.objects.update_or_create(
                item_code=product["code"],
                defaults={"max_discount": limit, "updated_by": request.user},
            )
            done.append(f"arzanladyş çägi {money(limit)}%")
        if data["salePriceTmt"] != Decimal(str(product["price"] or 0)):
            set_price(product, data["salePriceTmt"], request.user)
            done.append(f"täze baha {tmt(data['salePriceTmt'])} Logo Tiger operatoryna iberildi")
        text = ", ".join(done) or "üýtgeşme ýok"
        return Response({"success": True, "message": f"{product['name']}: {text}"})


# ---------------------------------------------------------------- customers


class CustomerInput(serializers.Serializer):
    name = serializers.CharField(max_length=255)
    phone = serializers.CharField(max_length=50, allow_blank=True, default="")
    type = serializers.ChoiceField(choices=CustomerKind.values, default=CustomerKind.RETAIL)
    companyName = serializers.CharField(max_length=255, required=False, allow_blank=True)
    city = serializers.CharField(max_length=100, required=False, allow_blank=True)

    def validate_phone(self, value):
        if sum(c.isdigit() for c in value) <= 5:  # the form starts with "+993 65"
            return ""
        phone = normalize_phone(value)
        if not re.fullmatch(r"\+\d{10,15}", phone):
            raise serializers.ValidationError("Telefon belgisi nädogry.")
        return phone


class ContractInput(serializers.Serializer):
    customerName = serializers.CharField(max_length=255)
    contractType = serializers.CharField(max_length=255)
    plannedAmountTmt = serializers.DecimalField(
        max_digits=14, decimal_places=2, min_value=Decimal("0.01")
    )
    discountPercent = serializers.DecimalField(
        max_digits=5, decimal_places=2, min_value=Decimal(0), max_value=Decimal(99), default=0
    )


def customer_payload(row: dict, tag: Customer | None, contract: Contract | None, since: str) -> dict:
    return {
        "id": row["code"],
        "code": row["code"],
        "name": row["name"],
        "isCompany": bool(tag and tag.kind == CustomerKind.CORPORATE),
        "city": row["city"] or (tag.city if tag else ""),
        "type": tag.kind if tag else CustomerKind.RETAIL.value,
        "phone": format_phone(row["phone"]),
        "companyName": tag.company_name if tag else "",
        "totalSalesTmt": money(row["total_sales"]),
        "ordersCount": row["invoice_count"],
        "personalDiscountLabel": f"{money(contract.discount_percent)}% (Şertnama)"
        if contract and contract.discount_percent
        else "",
        "assignedSeller": row["seller"],
        "lastOrderDate": full_date(row["last_date"]),
        "status": "Şertnamaly" if contract else "Aktiw",
        "isNewThisMonth": (row["created"] or "") >= since,
    }


def waiting_customer(customer: Customer) -> dict:
    """An app customer in the shape of a Tiger row."""
    return {
        "code": customer.code, "name": customer.name, "phone": customer.phone,
        "city": customer.city, "total_sales": 0, "month_sales": 0, "invoice_count": 0,
        "seller": "", "last_date": None,
        "created": timezone.localtime(customer.created_at).date().isoformat(),
    }


CHANNELS = {LeadSource.PHONE: "Jaň", LeadSource.WALK_IN: "Duşuşyk"}


@extend_schema(tags=["App: Commercial"], responses={200: OpenApiTypes.OBJECT})
class CustomersView(CommercialView):
    """The latest buyers first, at most 500; `?search=` looks through all of them."""

    @extend_schema(
        parameters=[OpenApiParameter(n, OpenApiTypes.STR) for n in ("segment", "status", "search")]
    )
    def get(self, request):
        month = this_month()
        since, until = month_days(month)
        tiger, tagged = get_customers(since, until), tagged_customers()
        contracts = {}
        for contract in Contract.objects.order_by("created_at"):
            contracts[contract.customer_name.casefold()] = contract
        pairs = [
            (waiting_customer(c), c)
            for c in Customer.objects.filter(tiger_entered_at=None)
        ] + [(row, tagged.get(row["code"])) for row in tiger]
        rows = [
            customer_payload(row, tag, contracts.get(row["name"].casefold()), since)
            for row, tag in pairs
        ]
        special = [r for r in rows if r["type"] in SPECIAL_KINDS]
        new = [r for r in rows if r["isNewThisMonth"]]
        query = request.query_params
        shown = {"vip": special, "new": new}.get(query.get("segment"), rows)
        wanted = query.get("status")
        if wanted and wanted != "all":
            shown = [r for r in shown if r["status"] == wanted]
        if search := (query.get("search") or "").strip().casefold():
            shown = [
                r for r in shown
                if any(search in r[key].casefold() for key in ("name", "code", "phone", "companyName"))
            ]
        logs = Lead.objects.filter(is_deleted=False).select_related("assigned_to")
        return Response(
            {
                "kpi": {
                    "totalCustomersCount": len(rows),
                    "newThisMonthCount": len(new),
                    "vipCorporateCount": len(special),
                    "vipSalesSharePercent": percent(
                        special_sales(tiger, tagged), month_sales(month)["net_revenue"]
                    ),
                    "activeBuyersCount": sum(row["month_sales"] > 0 for row in tiger),
                    "pendingContractRequestsCount": Contract.objects.filter(
                        tiger_entered_at=None
                    ).count(),
                },
                "counts": {
                    "all": len(rows),
                    "vipCorporate": len(special),
                    "newCustomers": len(new),
                    "crmLogs": logs.count(),
                },
                "customers": shown[:CUSTOMER_ROWS],
                "crmLogs": [
                    {
                        "id": str(lead.pk),
                        "customerId": lead.tiger_client_code,
                        "customerName": lead.name,
                        "author": display_name(lead.assigned_to) if lead.assigned_to else "",
                        "channel": CHANNELS.get(lead.source, "Bellik"),
                        "note": lead.notes or lead.get_visit_kind_display(),
                        "time": short_time(lead.created_at),
                    }
                    for lead in logs[:100]
                ],
            }
        )

    @extend_schema(request=CustomerInput, responses={201: OpenApiTypes.OBJECT})
    @transaction.atomic
    def post(self, request):
        """A phone Tiger already knows marks that customer instead of adding a second one."""
        data = self.read(CustomerInput)
        facts = {"kind": data["type"], "company_name": data.get("companyName", "")}
        if data.get("city"):
            facts["city"] = data["city"]
        phone, name = data["phone"], data["name"]
        same = Customer.objects.select_for_update().filter(phone=phone).first() if phone else None
        if same is None:
            known = self.in_tiger(phone, name) if phone else None
            if known is None:
                Customer.objects.create(name=name, phone=phone, created_by=request.user, **facts)
                message = f"{name} goşuldy we Logo Tiger operatoryna iberildi"
                return Response(
                    {"success": True, "message": message}, status=status.HTTP_201_CREATED
                )
            same = Customer.objects.filter(tiger_fiche_no=known["code"]).first() or Customer(
                name=known["name"], phone=phone, created_by=request.user,
                tiger_fiche_no=known["code"], tiger_entered_at=timezone.now(),
            )
        for field, value in facts.items():
            setattr(same, field, value)
        same.save()
        message = f"{same.name} öňden bar. Görnüşi: {data['type']}"
        return Response({"success": True, "message": message}, status=status.HTTP_201_CREATED)

    @staticmethod
    def in_tiger(phone: str, name: str) -> dict | None:
        found = [
            row for row in get_customers(*month_days(this_month()))
            if row["phone"] and normalize_phone(row["phone"]) == phone
        ]
        return next((r for r in found if r["name"].casefold() == name.casefold()), None) or (
            found[0] if found else None
        )


@extend_schema(tags=["App: Commercial"], responses={201: OpenApiTypes.OBJECT})
class ContractView(PriceDecisionView):
    @extend_schema(request=ContractInput)
    def post(self, request):
        data = self.read(ContractInput)
        if data["discountPercent"] > DIRECTOR_LIMIT and not request.user.is_baslyk:
            raise PermissionDenied(
                f"{money(DIRECTOR_LIMIT)}%-den ýokary arzanladyşy diňe Başlyk berip biler."
            )
        contract = Contract.objects.create(
            customer_name=data["customerName"],
            contract_type=data["contractType"],
            planned_amount=data["plannedAmountTmt"],
            discount_percent=data["discountPercent"],
            created_by=request.user,
        )
        return Response(
            {
                "success": True,
                "message": f"{contract.code} şertnama döredildi: {contract.customer_name}",
            },
            status=status.HTTP_201_CREATED,
        )


# ---------------------------------------------------------------- reports


def profit(revenue: float, cost: float, costed: float) -> float | None:
    """None while Tiger has no cost for most of the sales: it would look like pure profit."""
    if revenue <= 0 or costed < COSTED_ENOUGH * revenue:
        return None
    return revenue - cost


def category_rows(month) -> list[dict]:
    rows = get_sales_by_category(*month_days(month))
    top, rest = rows[:CATEGORY_ROWS], rows[CATEGORY_ROWS:]
    if rest:
        keys = ("net_revenue", "total_cost", "costed_revenue", "invoice_count")
        top = [*top, {"category": "Beýlekiler", **{k: sum(r[k] for r in rest) for k in keys}}]
    return top


def month_profit(month) -> tuple[float, float | None]:
    rows = get_sales_by_category(*month_days(month))
    total = {k: sum(r[k] for r in rows) for k in ("net_revenue", "total_cost", "costed_revenue")}
    return total["net_revenue"], profit(*total.values())


@extend_schema(tags=["App: Commercial"], responses={200: OpenApiTypes.OBJECT})
class ReportsView(CommercialView):
    """
    `hidden` names what this person may not see. `costMissing` means Tiger has no cost
    prices for the month yet, so profit is 0 although the person may see it.
    """

    @extend_schema(parameters=[OpenApiParameter("period", OpenApiTypes.STR)])
    def get(self, request):
        month = read_month(request.query_params.get("period"))
        sales, sellers, tiger = month_sales(month), list_sellers(month), app_sales(month)
        total, invoices = sales["net_revenue"], sales["invoice_count"]
        since, until = month_days(month)
        planned = [s for s in sellers if s.plan]
        customers, tagged = get_customers(since, until), tagged_customers()
        special = special_sales(customers, tagged)
        buyers = sum(
            row["month_sales"] > 0 and row["code"] in tagged
            and tagged[row["code"]].kind in SPECIAL_KINDS
            for row in customers
        )
        _, earned = month_profit(month)
        missing = earned is None and total > 0
        earned = (earned or 0) if self.sees_profit else 0
        average = average_plan(sellers)
        entered = percent(tiger["entered"], tiger["count"]) if tiger["count"] else 100
        return Response(
            {
                "period": f"{month:%Y-%m}",
                "periodLabel": month_label(month),
                "availablePeriods": [
                    {"value": f"{m:%Y-%m}", "label": month_label(m)} for m in recent_months()
                ],
                "hidden": [] if self.sees_profit else ["profit", "margin"],
                "costMissing": self.sees_profit and missing,
                "kpi": {
                    "totalSalesTmt": money(total),
                    "salesDeltaText": self.compared(month, total),
                    "planCompletionPercent": plan_done(sellers),
                    "netProfitTmt": money(earned),
                    "avgMarginPercent": percent(earned, total),
                    "marginDeltaText": "Logo Tiger-da özüne düşýän baha entek ýok"
                    if self.sees_profit and missing
                    else "",
                    "avgCheckTmt": round(total / invoices) if invoices else 0,
                    "ordersCount": invoices,
                    "vipSharePercent": percent(special, total),
                    "vipSalesTmt": money(special),
                    "vipActiveCount": buyers,
                },
                "categories": [self.category(i, row) for i, row in enumerate(category_rows(month))],
                "channels": [
                    self.channel(0, "Sergi zaly (Bölekleýin)", total - special, total),
                    self.channel(1, "Korporatiw & VIP", special, total),
                    {
                        "id": "ch-2", "label": "Satyjylaryň meýilnamasy (ortaça)",
                        "valueText": f"{average}%", "percent": min(average, 100),
                        "color": COLORS[2],
                    },
                    {
                        "id": "ch-3", "label": "Logo Tiger-a girizilen satuwlar",
                        "valueText": f"{entered}%", "percent": entered, "color": COLORS[3],
                    },
                ],
                "bossChecklist": [
                    {"id": "sales", "label": "Satuw hasaby:", "statusText": tmt(total)},
                    {
                        "id": "plans", "label": "Satyjylaryň meýilnamasy:",
                        "statusText": f"{len(planned)} / {len(sellers)} girizildi",
                    },
                    {"id": "tiger", "label": "Logo Tiger:", "statusText": tiger_status(tiger)},
                ],
                "sellerBreakdown": [
                    {
                        "id": s.id, "name": s.name, "ordersCount": s.orders,
                        "salesTmt": money(s.achieved), "kpiPercent": s.percent, "bonusTmt": 0,
                    }
                    for s in sellers
                ],
                "logoTigerReconciliation": {
                    "crmTotalTmt": money(tiger["app_total"]),
                    "erpTotalTmt": money(tiger["tiger_total"]),
                    "invoicesCount": tiger["count"],
                    "discrepanciesCount": tiger["wrong"],
                    "lastVerified": short_time(timezone.now()),
                },
            }
        )

    @staticmethod
    def compared(month, total: float) -> str:
        """Against the same days of the month before."""
        since, until = month_days(month)
        last = month - timedelta(days=1)
        start, end = month_days(last.replace(day=1))
        if month == this_month():
            end = min(end, f"{start[:8]}{until[8:]}")
        return change(total, get_sales_dashboard(start, end)["summary"]["net_revenue"])

    def category(self, index: int, row: dict) -> dict:
        earned = profit(row["net_revenue"], row["total_cost"], row["costed_revenue"])
        earned = (earned or 0) if self.sees_profit else 0
        name = row["category"] or "Topary ýok"
        return {
            "id": f"cat-{index}",
            "shortLabel": name[:14],
            "categoryName": name,
            "ordersCount": row["invoice_count"],
            "salesTmt": money(row["net_revenue"]),
            "marginPercent": percent(earned, row["net_revenue"]),
            "netProfitTmt": money(earned),
        }

    @staticmethod
    def channel(index: int, label: str, amount: float, total: float) -> dict:
        part = percent(amount, total)
        return {
            "id": f"ch-{index}", "label": label, "valueText": tmt(amount),
            "subValueText": f"({part}%)", "percent": part, "color": COLORS[index],
        }


class CommercialReportInput(serializers.Serializer):
    period = serializers.CharField(required=False, allow_blank=True)


@extend_schema(tags=["App: Commercial"], responses={200: OpenApiTypes.OBJECT})
class ReportSendView(CommercialView):
    """Writes the month's sales to every Baslyk in the team chat, without profit."""

    @extend_schema(request=CommercialReportInput)
    @transaction.atomic
    def post(self, request):
        month = read_month(self.read(CommercialReportInput).get("period"))
        sales, sellers, tiger = month_sales(month), list_sellers(month), app_sales(month)
        plan = sum(s.plan for s in sellers)
        lines = [
            f"Kommersiýa hasabaty, {month_label(month)}",
            f"Satuw: {tmt(sales['net_revenue'])} ({sales['invoice_count']} faktura)",
        ]
        if plan:
            lines.append(f"Meýilnama: {tmt(plan)} ({plan_done(sellers)}%)")
        lines += [f"{i}. {s.name}: {tmt(s.achieved)}" for i, s in enumerate(sellers[:5], 1) if s.achieved]
        lines.append(f"Logo Tiger: {tiger_status(tiger)}")
        send_to_bosses(request.user, "\n".join(lines))
        return Response({"success": True, "message": "Hasabat Başlyga çatda ugradyldy"})
