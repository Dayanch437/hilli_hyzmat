"""
Sales bonus. Baslyk sets tiers such as "plan 100% and above: 2% of sales"; the highest tier
a seller has reached applies to all of the month's sales. Everyone's pages use this file,
so no panel shows an amount of its own.
"""

import math
from dataclasses import dataclass, field
from datetime import date

from django.db import transaction
from django.db.models import Q
from django.http import Http404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers, status
from rest_framework.response import Response

from api.v1.common.permissions import IsBaslyk
from crm.models import BonusApproval, BonusAward, BonusRule
from hr.enums import Status
from hr.models import TaskProgress
from tiger.client import TigerConnectionError
from users.enums import Panel
from users.models import Staff

from .auth import PANEL_TITLES, display_name
from .common import AlreadyDecided, AppView, money, tmt
from .directives import panel_title
from .notifications import Kind, notify
from .sellers import (
    Seller,
    list_sellers,
    month_days,
    month_label,
    plan_done,
    read_month,
    recent_months,
    sold_today,
    this_month,
)

APPROVED, WAITING = "Tassyklanan", "Garaşylýan"
REASONS = (
    "Ýokary satuw görkezijisi",
    "Gijikmesiz gatnaşyk",
    "Gündelik check-list 100%",
    "Müşderi razylygy >95%",
)


def tiers_of(month: date) -> list[dict]:
    rule = BonusRule.objects.filter(from_month__lte=month).first()
    return rule.tiers if rule else []


def reached_rate(plan_percent: float, tiers: list[dict]) -> float:
    reached = [t for t in tiers if plan_percent >= t["minPlanPercent"]]
    return max(reached, key=lambda t: t["minPlanPercent"])["ratePercent"] if reached else 0


def sales_bonus(sales: float, plan_percent: float, tiers: list[dict]) -> int:
    """Rounded like `salesBonus` in the app, halves up."""
    return max(math.floor(sales * reached_rate(plan_percent, tiers) / 100 + 0.5), 0)


@dataclass
class Bonus:
    sales: float = 0
    plan_percent: float = 0
    from_sales: float = 0
    awards: list[BonusAward] = field(default_factory=list)
    approved: bool = False

    @property
    def extra(self) -> float:
        return float(sum(a.amount for a in self.awards))

    @property
    def total(self) -> float:
        return self.from_sales + self.extra


class MonthBonuses:
    """What Baslyk decided for one month, ready to be asked about each person."""

    def __init__(self, month: date):
        self.month, self.tiers = month, tiers_of(month)
        self.approvals = {a.staff_key: a for a in BonusApproval.objects.filter(month=month)}
        self.awards: dict[str, list[BonusAward]] = {}
        for award in BonusAward.objects.filter(month=month):
            self.awards.setdefault(award.staff_key, []).append(award)

    def _decided(self, keys: list[str]) -> tuple[BonusApproval | None, list[BonusAward]]:
        approval = next((self.approvals[k] for k in keys if k in self.approvals), None)
        return approval, [a for k in keys for a in self.awards.get(k, [])]

    def of_seller(self, seller: Seller) -> Bonus:
        approval, awards = self._decided(seller.keys)
        if approval:
            return Bonus(
                float(approval.sales), approval.plan_percent, float(approval.amount), awards, True
            )
        sales, plan = round(seller.achieved, 2), seller.exact_percent
        return Bonus(sales, plan, sales_bonus(sales, plan, self.tiers), awards)

    def of_staff(self, staff: Staff) -> Bonus:
        """Someone who does not sell: only what was given by hand."""
        approval, awards = self._decided(staff_keys(staff))
        return Bonus(awards=awards, approved=approval is not None)


def staff_keys(staff: Staff) -> list[str]:
    tiger = [f"t{staff.tiger_salesman_ref}"] if staff.tiger_salesman_ref else []
    return [*tiger, f"s{staff.pk}"]


def staff_bonuses(month: date, sellers: list[Seller] | None = None) -> dict[int, float]:
    """Month's bonus by staff id, for payroll pages."""
    bonuses = MonthBonuses(month)
    sellers = list_sellers(month) if sellers is None else sellers
    found = {s.staff.pk: bonuses.of_seller(s).total for s in sellers if s.staff}
    for person in Staff.objects.exclude(pk__in=found):
        if total := bonuses.of_staff(person).total:
            found[person.pk] = total
    return found


def own_bonus(staff: Staff) -> tuple[Bonus, Seller | None, float]:
    """This month's bonus of one person, their seller record and today's part of it."""
    bonuses = MonthBonuses(this_month())
    if Panel.SATYJY not in staff.get_panels() or staff.is_baslyk:
        return bonuses.of_staff(staff), None, 0
    me = next((s for s in list_sellers(this_month()) if s.staff and s.staff.pk == staff.pk), None)
    if me is None:
        return bonuses.of_staff(staff), None, 0
    bonus = bonuses.of_seller(me)
    sold = sold_today().get(me.key, (0, 0))[1] if bonuses.tiers and not bonus.approved else 0
    return bonus, me, sales_bonus(sold, bonus.plan_percent, bonuses.tiers)


def own_bonus_or_none(staff: Staff):
    """For pages that must open while Tiger is down."""
    try:
        return own_bonus(staff)
    except TigerConnectionError:
        return None


def rate_rows(tiers: list[dict]) -> list[dict]:
    return [
        {
            "label": f"Meýilnama {t['minPlanPercent']}% we ýokary",
            "rate": f"{t['ratePercent']}%",
        }
        for t in tiers
    ]


def approved_months(staff: Staff) -> list[dict]:
    """Earlier months with a decided amount; reads nothing from Tiger."""
    keys, rows = staff_keys(staff), []
    for month in recent_months()[1:]:
        approval, awards = MonthBonuses(month)._decided(keys)
        if approval:
            total = float(approval.amount) + float(sum(a.amount for a in awards))
            rows.append({"month": month_label(month), "value": tmt(total)})
    return rows


# ---------------------------------------------------------------- Baslyk's page


def task_shares(month: date) -> dict[int, str]:
    """Share of the month's directives each person has finished."""
    since, until = month_days(month)
    counts: dict[int, list[int]] = {}
    rows = TaskProgress.objects.filter(
        task__is_directive=True, task__is_deleted=False,
        task__created_at__date__gte=since, task__created_at__date__lte=until,
    ).exclude(task__status=Status.CANCELLED)
    for staff_id, state in rows.values_list("staff_id", "status"):
        done = counts.setdefault(staff_id, [0, 0])
        done[0] += state == Status.COMPLETED
        done[1] += 1
    return {pk: f"{round(100 * done / total)}%" for pk, (done, total) in counts.items()}


def bonus_row(key: str, name: str, role: str, bonus: Bonus, tasks: str) -> dict:
    return {
        "id": key,
        "name": name,
        "role": role,
        "kpiText": "",
        "attendance": "",  # attendance is not built yet
        "taskPct": tasks,
        "bonusTmt": money(bonus.total),
        "extraTmt": money(bonus.extra),
        "status": APPROVED if bonus.approved else WAITING,
    }


def bonus_people(month: date) -> tuple[list[dict], dict[str, tuple], list[Seller]]:
    """Rows of the page, and by row id the person with their bonus."""
    bonuses, tasks = MonthBonuses(month), task_shares(month)
    sellers, rows, people = list_sellers(month), [], {}
    for seller in sellers:
        bonus = bonuses.of_seller(seller)
        row = bonus_row(
            seller.key, seller.name, PANEL_TITLES[Panel.SATYJY], bonus,
            tasks.get(seller.staff.pk, "") if seller.staff else "",
        )
        plan = f"{bonus.plan_percent:.1f}% plan" if seller.plan else "meýilnama ýok"
        row["kpiText"] = f"{tmt(bonus.sales)} ({plan})"
        row["salesTmt"], row["planPercent"] = money(bonus.sales), bonus.plan_percent
        rows.append(row)
        people[seller.key] = (seller.name, seller.staff, bonus)

    selling = {s.staff.pk for s in sellers if s.staff}
    # Someone who has left stays on the months they were given something
    given = [int(k[1:]) for k in (*bonuses.awards, *bonuses.approvals) if k.startswith("s")]
    others = Staff.objects.filter(Q(is_active=True) | Q(pk__in=given)).exclude(pk__in=selling)
    for person in others.prefetch_related("roles").order_by("first_name", "username"):
        if person.is_baslyk:
            continue
        key, bonus = f"s{person.pk}", bonuses.of_staff(person)
        name, role = display_name(person), panel_title(person)
        rows.append(bonus_row(key, name, role, bonus, tasks.get(person.pk, "")))
        people[key] = (name, person, bonus)
    return rows, people, sellers


class PeriodInput(serializers.Serializer):
    period = serializers.CharField(max_length=7)

    def validate_period(self, value):
        month = read_month(value)
        if f"{month:%Y-%m}" != value:
            raise serializers.ValidationError("Aýy 2026-12 görnüşinde ýazyň.")
        return month


class AwardInput(PeriodInput):
    rowId = serializers.CharField(max_length=20)
    amountTmt = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=1)
    reason = serializers.CharField(max_length=500)


def whole(value: float) -> int | float:
    return int(value) if value.is_integer() else value


class TierInput(serializers.Serializer):
    minPlanPercent = serializers.FloatField()
    ratePercent = serializers.FloatField()

    # Written so that "nan" fails too
    def validate_minPlanPercent(self, value):
        if not 0 <= value <= 1000:
            raise serializers.ValidationError("Meýilnama göterimi 0-dan az bolmaly däl.")
        return whole(value)

    def validate_ratePercent(self, value):
        if not 0 < value <= 100:
            raise serializers.ValidationError("Göterim 0-dan uly, iň köp 100 bolmaly.")
        return whole(value)


class RuleInput(serializers.Serializer):
    tiers = TierInput(many=True, allow_empty=True, max_length=20)

    def validate_tiers(self, tiers):
        steps = [t["minPlanPercent"] for t in tiers]
        if len(set(steps)) != len(steps):
            raise serializers.ValidationError("Meýilnama göterimi gaýtalanýar.")
        return sorted(map(dict, tiers), key=lambda t: -t["minPlanPercent"])


class BossOnly(AppView):
    permission_classes = (IsBaslyk,)


def person_of(month: date, row_id: str) -> tuple:
    people = bonus_people(month)[1]
    if row_id not in people:
        raise Http404
    return people[row_id]


@extend_schema(tags=["App: Başlyk"], responses={200: OpenApiTypes.OBJECT})
class BonusesView(BossOnly):
    @extend_schema(parameters=[OpenApiParameter("period", OpenApiTypes.STR)])
    def get(self, request):
        month = read_month(request.query_params.get("period"))
        rows, _, sellers = bonus_people(month)
        return Response(
            {
                "period": f"{month:%Y-%m}",
                "planPercent": plan_done(sellers),
                "salesTiers": tiers_of(month),
                "reasons": REASONS,
                "rows": rows,
            }
        )

    @extend_schema(request=AwardInput, responses={201: OpenApiTypes.OBJECT})
    @transaction.atomic
    def post(self, request):
        """An award by hand. It leaves the status of the sales bonus as it was."""
        data = self.read(AwardInput)
        name, staff, _ = person_of(data["period"], data["rowId"])
        BonusAward.objects.create(
            month=data["period"], staff_key=data["rowId"], amount=data["amountTmt"],
            reason=data["reason"], given_by=request.user,
        )
        if staff:
            notify(
                [staff], Kind.APPROVAL, f"Size bonus berildi: {tmt(data['amountTmt'])}",
                f"{month_label(data['period'])}. {data['reason']}",
            )
        return Response(
            {"success": True, "message": f"{name}: +{tmt(data['amountTmt'])} bonus goşuldy"},
            status=status.HTTP_201_CREATED,
        )


@extend_schema(tags=["App: Başlyk"], responses={200: OpenApiTypes.OBJECT})
class BonusApproveView(BossOnly):
    """Freezes the sales bonus as it is at this moment."""

    @extend_schema(request=PeriodInput)
    @transaction.atomic
    def post(self, request, pk: str):
        month = self.read(PeriodInput)["period"]
        name, staff, bonus = person_of(month, pk)
        _, created = (None, False) if bonus.approved else BonusApproval.objects.get_or_create(
            month=month,
            staff_key=pk,
            defaults={
                "sales": round(bonus.sales, 2), "plan_percent": bonus.plan_percent,
                "amount": bonus.from_sales, "approved_by": request.user,
            },
        )
        if not created:
            raise AlreadyDecided(f"{name}: bu aýyň bonusy eýýäm tassyklanan.")
        if staff:
            notify(
                [staff], Kind.APPROVAL, f"Bonusyňyz tassyklandy: {tmt(bonus.total)}",
                month_label(month),
            )
        return Response({"success": True, "message": f"{name}: bonus tassyklandy"})


@extend_schema(tags=["App: Başlyk"], responses={200: OpenApiTypes.OBJECT})
class BonusRuleView(BossOnly):
    """Applies to this month and later ones; approved bonuses and past months stay."""

    @extend_schema(request=RuleInput)
    def put(self, request):
        BonusRule.objects.create(
            tiers=self.read(RuleInput)["tiers"], from_month=this_month(), set_by=request.user
        )
        return Response({"success": True, "message": "Bonus düzgüni saklandy"})
