"""Baslyk's sales archive and monthly report. Figures come from Logo Tiger."""

from datetime import date

from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.response import Response

from api.v1.common.permissions import IsBaslyk
from crm.enums import PaymentMethod
from crm.models import Lead, Order
from tiger.services import (
    get_daily_sales,
    get_expenses,
    get_sales_by_category,
    get_sales_documents,
)

from .auth import display_name
from .commercial import app_sales, category_rows, month_sales, sales_before
from .common import AppView, gross_profit, money, percent, short_time, tmt
from .orders import PAID_STATUSES, SALE_METHODS, product_label
from .sellers import month_days, read_month

LISTED = 500
GROUPS = {PaymentMethod.CASH: "cash", PaymentMethod.INSTALLMENT: "credit"}
PERIOD = OpenApiParameter("period", OpenApiTypes.STR)


def delta_percent(now: float, before: float) -> float:
    return round(100 * (now - before) / before, 1) if before else 0


def count_visits(since: date, until: date) -> int:
    """People the sellers wrote down as visited or asked without buying."""
    visits = Lead.objects.filter(created_at__date__gte=since, created_at__date__lte=until)
    return visits.exclude(visit_kind="").count()


def month_expenses(month: date) -> float:
    return sum(row["amount"] for row in get_expenses(*month_days(month), limit=5000))


def month_net(month: date) -> tuple[float | None, float]:
    """Sales minus cost of goods and expenses, and its share; None while costs are missing."""
    sales = month_sales(month)
    gross = gross_profit(sales["net_revenue"], sales["total_cost"], sales["costed_revenue"])
    if gross is None:
        return None, 0
    net = gross - month_expenses(month)
    return net, percent(net, sales["net_revenue"])


def tiger_state(month: date) -> dict:
    """In sync means that every app sale of the month is in Tiger with the same amount."""
    figures = app_sales(month)
    return {
        "inSync": not figures["waiting"] and not figures["wrong"],
        "lastSyncLabel": timezone.localtime().strftime("%d.%m.%Y, %H:%M"),  # read at this moment
    }


def payment(order: Order | None) -> dict:
    """Tiger does not note how an invoice was paid; the app knows it for its own sales."""
    if order is None:
        return {"paymentMethod": "", "paymentGroup": ""}
    return {
        "paymentMethod": SALE_METHODS[order.payment_method],
        "paymentGroup": GROUPS.get(order.payment_method, "card"),
    }


def archive_rows(month: date) -> list[dict]:
    """App sales the operator has not entered yet, then Tiger's invoices, newest first."""
    since, until = month_days(month)
    documents = get_sales_documents(since, until, limit=LISTED)
    entered = {
        o.tiger_fiche_no: o
        for o in Order.objects.filter(tiger_fiche_no__in=[d["code"] for d in documents])
    }
    waiting = Order.objects.filter(
        status__in=PAID_STATUSES, tiger_entered_at=None,
        paid_at__date__gte=since, paid_at__date__lte=until,
    ).select_related("seller").order_by("-paid_at")
    rows = [
        {
            "code": order.code,
            "productName": product_label(order),
            "seller": display_name(order.seller),
            **payment(order),
            "amountTmt": money(order.amount),
            "dateTime": short_time(order.paid_at),
            "logoTigerStatus": "Logo Tiger-a girizilmeli",
        }
        for order in waiting[:LISTED]
    ]
    return rows + [
        {
            "code": d["code"],
            "productName": d["product"]
            + (f" (+{d['line_count'] - 1})" if d["line_count"] > 1 else ""),
            "seller": d["seller"],
            **payment(entered.get(d["code"])),
            "amountTmt": money(d["amount"]),
            "dateTime": ".".join(reversed(d["date"].split("-"))),
            "logoTigerStatus": "Logo Tiger-da",
        }
        for d in documents
    ]


class ReportView(AppView):
    permission_classes = (IsBaslyk,)


@extend_schema(tags=["App: Başlyk"], responses={200: OpenApiTypes.OBJECT})
class SalesArchiveView(ReportView):
    """
    `rows` holds the newest 500 invoices; `tiger.receiptsCount` counts all of them. The
    payment is empty when only Tiger knows the sale. `costMissing`: profit is not known yet.
    """

    @extend_schema(parameters=[PERIOD])
    def get(self, request):
        month, today = read_month(request.query_params.get("period")), timezone.localdate()
        sales, rows, (net, _) = month_sales(month), archive_rows(month), month_net(month)
        day = next(iter(get_daily_sales(today.isoformat(), today.isoformat())), None)
        total, groups = sales["net_revenue"], [row["paymentGroup"] for row in rows]
        return Response(
            {
                "period": f"{month:%Y-%m}",
                "kpi": {
                    "monthSalesTmt": money(total),
                    "monthDeltaPercent": delta_percent(total, sales_before(month)),
                    "itemsSold": money(
                        sum(row["pieces"] for row in get_sales_by_category(*month_days(month)))
                    ),
                    "todaySalesTmt": money(day["net_revenue"]) if day else 0,
                    "todayOrders": day["invoice_count"] if day else 0,
                    "netProfitTmt": money(net),
                },
                "costMissing": net is None,
                "tabCounts": {
                    "all": len(rows), **{g: groups.count(g) for g in ("cash", "card", "credit")},
                },
                "rows": rows,
                "categories": [
                    {
                        "label": row["category"] or "Topary ýok",
                        "pct": percent(row["net_revenue"], total),
                        "amountTmt": money(row["net_revenue"]),
                    }
                    for row in category_rows(month)
                ],
                "tiger": {**tiger_state(month), "receiptsCount": sales["invoice_count"]},
            }
        )


@extend_schema(tags=["App: Başlyk"], responses={200: OpenApiTypes.OBJECT})
class MonthlyReportView(ReportView):
    """
    Customers are Tiger's sales invoices and the visits sellers wrote down. There are no
    plans by category and nobody notes why a customer did not buy, so these stay empty.
    """

    @extend_schema(parameters=[PERIOD])
    def get(self, request):
        month = read_month(request.query_params.get("period"))
        since, until = (date.fromisoformat(day) for day in month_days(month))
        sales, (net, margin) = month_sales(month), month_net(month)
        weeks = self.weeks(since, until)
        buyers = sum(week["buyers"] for week in weeks)
        return Response(
            {
                "period": f"{month:%Y-%m}",
                "kpi": {
                    "salesTmt": money(sales["net_revenue"]),
                    "salesDeltaPercent": delta_percent(sales["net_revenue"], sales_before(month)),
                    "netProfitTmt": money(net),
                    "marginPercent": margin,
                    "customers": sum(week["customers"] for week in weeks),
                    "buyers": buyers,
                    "expensesTmt": money(month_expenses(month)),
                },
                "costMissing": net is None,
                "weeks": [
                    {k: week[k] for k in ("label", "salesTmt", "customers")} for week in weeks
                ],
                "categories": [
                    {
                        "category": row["category"] or "Topary ýok",
                        "plan": "—",
                        "actual": tmt(row["net_revenue"]),
                        "pct": "—",
                        "variant": "neutral",
                    }
                    for row in category_rows(month)
                ],
                "nonBuyReasons": [],
                "tiger": tiger_state(month),
            }
        )

    @staticmethod
    def weeks(since: date, until: date) -> list[dict]:
        """Days 1-7, 8-14, 15-21 and the rest; weeks that have not begun are absent."""
        days = get_daily_sales(since.isoformat(), until.isoformat())
        rows = []
        for number, first in enumerate((1, 8, 15, 22), start=1):
            if first > until.day:
                break
            start = since.replace(day=first)
            end = until if number == 4 else min(until, since.replace(day=first + 6))
            mine = [d for d in days if start.isoformat() <= d["date"] <= end.isoformat()]
            buyers = sum(d["invoice_count"] for d in mine)
            rows.append(
                {
                    "label": f"{number}-nji hepde",
                    "salesTmt": money(sum(d["net_revenue"] for d in mine)),
                    "buyers": buyers,
                    "customers": buyers + count_visits(start, end),
                }
            )
        return rows
