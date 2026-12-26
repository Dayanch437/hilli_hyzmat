"""Who sells, how much, and the sales plan of each seller."""

import re
from calendar import monthrange
from dataclasses import dataclass
from datetime import date, timedelta

from django.db.models import Count, Sum
from django.http import Http404
from django.utils import timezone

from crm.models import Order, SalesTarget
from tiger.services import get_sales_by_seller
from users.enums import Panel
from users.models import Staff

from .auth import display_name
from .common import percent
from .orders import PAID_STATUSES

MONTHS = (
    "Ýanwar", "Fewral", "Mart", "Aprel", "Maý", "Iýun",
    "Iýul", "Awgust", "Sentýabr", "Oktýabr", "Noýabr", "Dekabr",
)
MONTHS_OFFERED = 12
RECENT = timedelta(days=60)


def short_name(name: str) -> str:
    first, _, last = name.partition(" ")
    return f"{first} {last[0]}." if last else first


def month_label(month: date) -> str:
    return f"{MONTHS[month.month - 1]} {month.year}"


def this_month() -> date:
    return timezone.localdate().replace(day=1)


def recent_months() -> list[date]:
    months = [this_month()]
    while len(months) < MONTHS_OFFERED:
        months.append((months[-1] - timedelta(days=1)).replace(day=1))
    return months


def read_month(text: str | None) -> date:
    """2026-12 -> its first day. Anything unusable or not offered means the current month."""
    if match := re.fullmatch(r"(20\d\d)-(0[1-9]|1[0-2])", text or ""):
        month = date(int(match[1]), int(match[2]), 1)
        if month in recent_months():
            return month
    return this_month()


def month_days(month: date) -> tuple[str, str]:
    """First and last day; the current month ends today."""
    last = month.replace(day=monthrange(month.year, month.month)[1])
    return month.isoformat(), min(last, timezone.localdate()).isoformat()


@dataclass
class Seller:
    """A salesman in Tiger, a person with the seller panel, or both when they are linked."""

    ref: int | None
    staff: Staff | None
    name: str
    code: str
    achieved: float = 0
    orders: int = 0
    plan: float = 0

    @property
    def key(self) -> str:
        return f"t{self.ref}" if self.ref else f"s{self.staff.pk}"

    @property
    def id(self) -> str:
        """Directives go to people, so a person's id is the staff id."""
        return str(self.staff.pk) if self.staff else self.key

    @property
    def keys(self) -> list[str]:
        """Records made before the person was linked to Tiger carry the staff key."""
        return list(dict.fromkeys([self.key, *([f"s{self.staff.pk}"] if self.staff else [])]))

    @property
    def percent(self) -> float:
        return round(self.exact_percent, 1)

    @property
    def exact_percent(self) -> float:
        return 100 * self.achieved / self.plan if self.plan else 0


def list_sellers(month: date) -> list[Seller]:
    """
    Linked sellers and Tiger's own are measured by Tiger's invoices. Someone not linked to
    Tiger is measured by their paid app sales, which are not part of Tiger's total.
    """
    since, until = month_days(month)
    linked, others = {}, []
    for person in Staff.objects.filter(is_active=True).prefetch_related("roles"):
        if person.is_baslyk or Panel.SATYJY not in person.get_panels():
            continue
        if person.tiger_salesman_ref:
            linked[person.tiger_salesman_ref] = person
        else:
            others.append(person)

    sellers = []
    for row in get_sales_by_seller((month - RECENT).isoformat(), since, until):
        person = linked.pop(row["ref"], None)
        if person is None and not row["name"]:
            continue  # invoices without a known salesman
        sellers.append(
            Seller(
                row["ref"], person, display_name(person) if person else row["name"],
                row["code"], row["net_revenue"], row["invoice_count"],
            )
        )
    sellers += [
        Seller(ref, person, display_name(person), f"#{person.pk}") for ref, person in linked.items()
    ]
    own = {
        row["seller"]: row
        for row in Order.objects.filter(
            seller__in=others,
            status__in=PAID_STATUSES,
            paid_at__date__gte=since,
            paid_at__date__lte=until,
        )
        .values("seller")
        .annotate(total=Sum("amount"), orders=Count("id"))
        .order_by()
    }
    for person in others:
        row = own.get(person.pk, {})
        sellers.append(
            Seller(None, person, display_name(person), f"#{person.pk}",
                   float(row.get("total", 0)), row.get("orders", 0))
        )

    plans = dict(SalesTarget.objects.filter(month=month).values_list("seller_key", "amount"))
    for seller in sellers:
        # A plan made before the person was linked to Tiger still counts
        plan = plans.get(seller.key) or (seller.staff and plans.get(f"s{seller.staff.pk}"))
        seller.plan = float(plan or 0)
    return sorted(sellers, key=lambda s: (-s.achieved, s.name))


def plan_done(sellers: list[Seller]) -> float:
    """Only sellers with a plan count: others' sales would make it look fulfilled."""
    planned = [s for s in sellers if s.plan]
    return percent(sum(s.achieved for s in planned), sum(s.plan for s in planned))


def sold_today() -> dict[str, tuple[int, float]]:
    """Today's invoices and amount by seller key."""
    day = timezone.localdate().isoformat()
    found = {
        f"t{row['ref']}": (row["invoice_count"], row["net_revenue"])
        for row in get_sales_by_seller(day, day, day)
    }
    app = (
        Order.objects.filter(status__in=PAID_STATUSES, paid_at__date=day)
        .values("seller")
        .annotate(total=Sum("amount"), orders=Count("id"))
        .order_by()
    )
    return found | {f"s{row['seller']}": (row["orders"], float(row["total"])) for row in app}


def find_seller(seller_id: str, month: date | None = None) -> Seller:
    for seller in list_sellers(month or this_month()):
        if seller_id in (seller.id, seller.key):
            return seller
    raise Http404


def set_plan(seller: Seller, month: date, amount, author: Staff) -> None:
    SalesTarget.objects.update_or_create(
        month=month, seller_key=seller.key, defaults={"amount": amount, "set_by": author}
    )


def own_plan(staff: Staff) -> float:
    """This month's plan of one person, without asking Tiger."""
    keys = [f"t{staff.tiger_salesman_ref}"] if staff.tiger_salesman_ref else []
    keys.append(f"s{staff.pk}")
    plans = dict(
        SalesTarget.objects.filter(month=this_month(), seller_key__in=keys).values_list(
            "seller_key", "amount"
        )
    )
    return next((float(plans[key]) for key in keys if key in plans), 0)


def daily_plan(staff: Staff) -> int:
    """The app compares today's sales with the plan, so it needs one day's share."""
    today = timezone.localdate()
    return round(own_plan(staff) / monthrange(today.year, today.month)[1])
