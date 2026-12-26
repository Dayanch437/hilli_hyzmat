"""Baslyk home page."""

from datetime import timedelta

from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework.response import Response

from api.v1.common.permissions import IsBaslyk
from hr.enums import Status
from hr.models import Task, Vacancy
from tiger.services import get_daily_sales, get_recent_sales_invoices, get_sales_by_category
from users.models import Staff

from .boss_reports import count_visits, delta_percent, month_net
from .common import AppView, gross_profit, percent
from .sellers import month_days, this_month

SHARES = 5
DAY_NAMES = ("Duş", "Siş", "Çar", "Pen", "Anna", "Şen", "Ýek")


def compact_tmt(amount: float) -> str:
    if abs(amount) < 1000:
        return f"{amount:.0f} TMT"
    return f"{amount / 1000:.1f}".removesuffix(".0") + "K TMT"


def last_week_sales() -> list[dict]:
    """Seven rows ending today; days without sales are zero."""
    today = timezone.localdate()
    days = [today - timedelta(days=i) for i in range(6, -1, -1)]
    rows = {r["date"]: r for r in get_daily_sales(days[0].isoformat(), today.isoformat())}
    empty = {"net_revenue": 0, "total_cost": 0, "costed_revenue": 0, "invoice_count": 0}
    return [{**empty, **rows.get(day.isoformat(), {}), "day": day} for day in days]


@extend_schema(tags=["App: Başlyk"], responses={200: OpenApiTypes.OBJECT})
class WeeklySalesView(AppView):
    permission_classes = (IsBaslyk,)

    def get(self, request):
        week = last_week_sales()
        return Response(
            [
                {
                    "day": DAY_NAMES[row["day"].weekday()],
                    "date": row["day"].isoformat(),
                    "amount": round(row["net_revenue"]),
                    "label": compact_tmt(row["net_revenue"]),
                    "highlight": index == len(week) - 1,
                }
                for index, row in enumerate(week)
            ]
        )


@extend_schema(tags=["App: Başlyk"], responses={200: OpenApiTypes.OBJECT})
class BossDashboardView(AppView):
    """
    `net_profit` is today's sales minus cost of goods; expenses are not subtracted. It is 0
    with `cost_missing` while Tiger has no cost prices for today's sales.
    Month figures subtract Tiger's expenses. `staff_online` counts people using the app now. `live_staff` waits for attendance.
    """

    permission_classes = (IsBaslyk,)

    def get(self, request):
        week, month = last_week_sales(), this_month()
        today, asked = week[-1], count_visits(timezone.localdate(), timezone.localdate())
        net, margin = month_net(month)
        profit = gross_profit(
            today["net_revenue"], today["total_cost"], today["costed_revenue"]
        )
        staff = list(Staff.objects.filter(is_active=True))
        open_directives = Task.objects.filter(is_directive=True).exclude(
            status__in=(Status.COMPLETED, Status.CANCELLED)
        )
        directives = Task.objects.filter(is_directive=True, created_at__date__gte=month).exclude(
            status=Status.CANCELLED
        )
        optional = {
            "customers": {
                "total": today["invoice_count"] + asked,
                "bought": today["invoice_count"],
                "asked": asked,
            },
            "tasks": {
                "done": directives.filter(status=Status.COMPLETED).count(),
                "total": directives.count(),
            },
            "open_positions": Vacancy.objects.filter(is_open=True).count(),
        }
        # The app shows "-" for a figure that is absent, which is truer than 0
        if week[-2]["net_revenue"] > 0:
            optional["sales_delta_percent"] = delta_percent(
                today["net_revenue"], week[-2]["net_revenue"]
            )
        if net is not None:
            optional |= {"month_net_profit": round(net), "month_margin_percent": margin}
        return Response(
            {
                "kpi": {
                    **optional,
                    "sales_today": round(today["net_revenue"]),
                    "staff_online": {
                        "online": sum(person.is_online for person in staff),
                        "total": len(staff),
                    },
                    "net_profit": round(profit or 0),
                    "pending_directives": open_directives.count(),
                },
                "cost_missing": profit is None,
                "category_share": self.shares(month),
                "live_staff": [],
                "recent_sales": [
                    {
                        "id": str(inv["invoice_ref"]),
                        "code": inv["fiche_no"],
                        "productName": "",
                        "customerName": inv["client_name"],
                        "customerPhone": inv["client_phone"],
                        "sellerName": "",
                        "source": "Satyjydan",
                        "amountTmt": round(inv["net_total"]),
                        "paymentMethod": "",
                        "status": "Tassyklandy",
                        "createdAt": inv["date"],
                        "logoTigerSynced": True,
                    }
                    for inv in get_recent_sales_invoices(limit=10)
                ],
            }
        )

    @staticmethod
    def shares(month) -> list[dict]:
        rows = [r for r in get_sales_by_category(*month_days(month)) if r["net_revenue"] > 0]
        total = sum(r["net_revenue"] for r in rows)
        shares = [(r["category"] or "Topary ýok", r["net_revenue"]) for r in rows]
        if len(shares) > SHARES:
            rest = sum(amount for _, amount in shares[SHARES - 1:])
            shares = [*shares[: SHARES - 1], ("Beýlekiler", rest)]
        return [{"label": name, "pct": percent(amount, total)} for name, amount in shares]
