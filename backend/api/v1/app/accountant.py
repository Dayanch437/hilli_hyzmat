"""
Accountant panel. Figures come from Logo Tiger; what the accountant adds here waits for the
Tiger operator. Profit and payroll appear only with the accountingPayroll switch.
"""

from datetime import date, timedelta
from decimal import Decimal

from django.db import IntegrityError, transaction
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.response import Response

from api.v1.common.permissions import has_access
from crm.enums import OrderStatus, PaymentMethod
from crm.models import FinanceEntry, Order, PayrollApproval, TaxFiling
from hr.models import KpiSheet
from tiger.services import (
    get_collections,
    get_expenses,
    get_invoice_totals,
    get_money_accounts,
    get_money_movements,
    get_payroll,
    get_sales_dashboard,
    get_sales_documents,
)
from users.enums import AccessKey, Panel
from users.models import Staff
from users.phones import format_phone

from .auth import display_name
from .bonuses import MonthBonuses, staff_bonuses
from .chat import send_to_bosses
from .checks import tiger_latency_ms
from .common import AppView, NotAvailable, PanelAccess, gross_profit, money, short_time
from .orders import PAID_STATUSES, product_label
from .seller import start_of_month
from .sellers import list_sellers, this_month

Kind = FinanceEntry.Kind
PAYROLL = "Işgär tölegleri"
OTHER = "Materiallar"
# Tiger service card -> the six groups the app knows. Everything else lands in OTHER.
EXPENSE_GROUPS = {
    "770.002": "Arenda",
    "770.004": "Kommunal",
    "770.009": "Kommunal",
    "770.005": "Ulag & Ýangyç",
    "770.007": "Ulag & Ýangyç",
    "770.003": PAYROLL,
    "770.014": PAYROLL,
    "770.016": "Marketing",
}
TAX_CARDS = ("770.012", "770.018", "770.023", "770.024")
GROUPS = (OTHER, "Arenda", "Ulag & Ýangyç", "Kommunal", PAYROLL, "Marketing")
COLORS = ("#991B1B", "#C2410C", "#0F766E", "#1D4ED8", "#7C3AED", "#64748B")
CONFIRMED, WAITING = "Tassyklanan", "Garaşylýar"
PAYMENT_TYPES = ("Nagt", "Karta", "Garaşaryna")


def month_range() -> tuple[str, str]:
    today = timezone.localdate()
    return today.replace(day=1).isoformat(), today.isoformat()


def day_text(iso: str) -> str:
    year, month, day = iso.split("-")
    return f"{day}.{month}"


def share(part, total) -> int:
    return round(100 * float(part) / float(total)) if total else 0


def waiting_entries(*kinds: str):
    entries = FinanceEntry.objects.filter(tiger_entered_at=None).select_related("created_by")
    return entries.filter(kind__in=kinds) if kinds else entries


def waiting_orders():
    return (
        Order.objects.filter(status__in=PAID_STATUSES, tiger_entered_at=None)
        .select_related("seller")
        .order_by("-paid_at")
    )


class AccountantView(AppView):
    permission_classes = (PanelAccess,)
    panel = Panel.BUHGALTER
    read_access = (AccessKey.CASH_REGISTER,)

    @property
    def sees_payroll(self) -> bool:
        return has_access(self.request.user, AccessKey.ACCOUNTING_PAYROLL)

    def expenses(self, since: str, until: str) -> list[dict]:
        rows = get_expenses(since, until)
        for row in rows:
            row["group"] = EXPENSE_GROUPS.get(row["category_code"], OTHER)
        return rows if self.sees_payroll else [r for r in rows if r["group"] != PAYROLL]

    def movements(self) -> list[dict]:
        rows = get_money_movements(*month_range(), limit=500)
        return rows if self.sees_payroll else [r for r in rows if not r["is_staff"]]


def accounts_summary() -> tuple[list[dict], Decimal, Decimal]:
    accounts = get_money_accounts()
    total = lambda kind: sum(
        a["balance_tmt"] for a in accounts if a["kind"] == kind and a["currency"] == "TMT"
    )
    return accounts, total("cash"), total("bank")


def account_key(kind: str, bank: str, banks: list[str]) -> str:
    """The app has four fixed filter keys: cash, two banks and "other"."""
    if kind == "cash":
        return "nagt"
    position = banks.index(bank) if bank in banks else 2
    return ("halkbank", "senagat", "ulag")[min(position, 2)]


def bank_names(accounts: list[dict]) -> list[str]:
    return list(dict.fromkeys(a["bank"] for a in accounts if a["kind"] == "bank"))


@extend_schema(tags=["App: Accountant"], responses={200: OpenApiTypes.OBJECT})
class BalanceView(AccountantView):
    def get(self, request):
        _, cash, bank = accounts_summary()
        return Response(
            {
                "cash_tmt": money(cash),
                "bank_tmt": money(bank),
                "total_balance_tmt": money(cash + bank),
                "updated_at": timezone.now().isoformat(),
            }
        )


@extend_schema(tags=["App: Accountant"], responses={200: OpenApiTypes.OBJECT})
class DashboardView(AccountantView):
    """`hidden` names figures this person may not see; their value is then 0."""

    def get(self, request):
        since, until = month_range()
        sales = get_sales_dashboard(since, until)["summary"]
        gross = gross_profit(sales["net_revenue"], sales["total_cost"], sales["costed_revenue"])
        expenses = self.expenses(since, until)
        spent = sum(row["amount"] for row in expenses)
        accounts, cash, bank = accounts_summary()
        rows = [transaction_payload(row, bank_names(accounts)) for row in self.movements()]
        kinds = [row["category"] for row in rows]
        orders = list(waiting_orders()[:200])
        entries = list(self.visible_entries())
        waiting = len(orders) + len(entries)
        balances = [
            {
                "id": a["code"],
                "label": a["name"],
                "amountTmt": money(a["balance_tmt"]),
                "accountKey": account_key(a["kind"], a["bank"], bank_names(accounts)),
            }
            for a in accounts
            if a["currency"] == "TMT"
        ]
        app_total = sum(order.amount for order in orders)
        return Response(
            {
                "kpi": {
                    "monthly_revenue_tmt": money(sales["net_revenue"]),
                    "monthly_orders_count": sales["invoice_count"],
                    "monthly_growth_pct": growth(since, until, sales["net_revenue"]),
                    "total_expenses_tmt": money(spent),
                    "expenses_subtitle": f"{len(expenses)} çykdajy"
                    + ("" if self.sees_payroll else " (aýlyksyz)"),
                    "net_profit_tmt": money(gross - spent)
                    if self.sees_payroll and gross is not None
                    else 0,
                    "plan_completion_pct": 0,
                    "tiger_sync_status": f"{waiting} garaşýar" if waiting else "Gabat gelýär",
                    "tiger_diff_tmt": money(app_total),
                    "tiger_badge_count": waiting,
                },
                "hidden": [] if self.sees_payroll else ["net_profit_tmt", "payroll"],
                "cost_missing": self.sees_payroll and gross is None,
                "tab_counts": {
                    "all": len(rows) + len(entries),
                    "income": kinds.count("income"),
                    "expense": kinds.count("expense"),
                    "payroll": kinds.count("payroll"),
                    "pending": len(entries),
                },
                "balances": balances,
                "total_balance_tmt": money(cash + bank),
                "tiger_audit": {
                    "online": True,
                    "status_label": f"{waiting} amal Logo Tiger-a girizilmeli"
                    if waiting
                    else "Ähli amallar girizildi",
                    "crm_total_tmt": money(app_total),
                    "tiger_total_tmt": 0,
                    "match_label": f"{len(orders)} satuw, {len(entries)} beýleki",
                },
                "pending_payments": [
                    {"id": str(e.pk), "label": e.description or e.counterparty or e.code,
                     "amountTmt": money(e.amount)}
                    for e in entries[:20]
                ],
            }
        )

    def visible_entries(self):
        entries = waiting_entries()
        return entries if self.sees_payroll else entries.exclude(kind=Kind.ADVANCE)


def growth(since: str, until: str, revenue: float) -> str:
    """Compared with the same days of the previous month."""
    start, end = date.fromisoformat(since), date.fromisoformat(until)
    last = start - timedelta(days=1)
    before_start = last.replace(day=1)
    before_end = min(before_start + (end - start), last)
    before = get_sales_dashboard(before_start.isoformat(), before_end.isoformat())["summary"]
    if not before["net_revenue"]:
        return ""
    change = 100 * (revenue - before["net_revenue"]) / before["net_revenue"]
    return f"{change:+.1f}%"


def transaction_payload(row: dict, banks: list[str]) -> dict:
    incoming = row["sign"] == 0
    return {
        "id": f"{row['kind']}-{row['ref']}",
        "code": row["code"] or f"BN-{row['ref']}",
        "dateTime": day_text(row["date"]),
        "description": row["description"] or row["counterparty"],
        "counterparty": row["counterparty"],
        "accountLabel": row["account_name"],
        "accountKey": account_key(row["kind"], row["bank"], banks),
        "amountTmt": money(row["amount"] if incoming else -row["amount"]),
        "category": "payroll" if row["is_staff"] else "income" if incoming else "expense",
        "status": CONFIRMED,
    }


def entry_transaction(entry: FinanceEntry) -> dict:
    return {
        "id": f"app-{entry.pk}",
        "code": entry.code,
        "dateTime": short_time(entry.created_at),
        "description": entry.description or entry.get_kind_display(),
        "counterparty": entry.counterparty or entry.to_account,
        "accountLabel": entry.account,
        "accountKey": "nagt",
        "amountTmt": money(entry.amount if entry.kind == Kind.INCOME else -entry.amount),
        "category": "pending",
        "status": "Garaşylýan",
    }


class TransactionInput(serializers.Serializer):
    description = serializers.CharField(max_length=2000)
    counterparty = serializers.CharField(max_length=255, required=False, allow_blank=True)
    accountKey = serializers.CharField(max_length=50, required=False, allow_blank=True)
    accountLabel = serializers.CharField(max_length=255, required=False, allow_blank=True)
    amountTmt = serializers.DecimalField(max_digits=12, decimal_places=2)
    category = serializers.ChoiceField(choices=("income", "expense", "payroll", "pending"))

    def validate_amountTmt(self, value):
        if value == 0:
            raise serializers.ValidationError("Möçberi giriziň.")
        return value


def positive_amount():
    return serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0.01"))


@extend_schema(tags=["App: Accountant"], responses={200: OpenApiTypes.OBJECT})
class TransactionsView(AccountantView):
    """This month's cash and bank lines from Tiger, after the entries still waiting for it."""

    def get(self, request):
        entries = waiting_entries()
        if not self.sees_payroll:
            entries = entries.exclude(kind=Kind.ADVANCE)
        banks = bank_names(get_money_accounts())
        return Response(
            [entry_transaction(e) for e in entries[:100]]
            + [transaction_payload(row, banks) for row in self.movements()]
        )

    @extend_schema(request=TransactionInput, responses={201: OpenApiTypes.OBJECT})
    def post(self, request):
        data = self.read(TransactionInput)
        amount = data["amountTmt"]
        outgoing = amount < 0 or data["category"] in ("expense", "payroll")
        entry = FinanceEntry.objects.create(
            kind=Kind.EXPENSE if outgoing else Kind.INCOME,
            amount=abs(amount),
            description=data["description"],
            counterparty=data.get("counterparty", ""),
            category=PAYROLL if data["category"] == "payroll" else "",
            account=data.get("accountLabel", ""),
            created_by=request.user,
        )
        return Response(
            {"success": True, "transaction": entry_transaction(entry)},
            status=status.HTTP_201_CREATED,
        )


class TransferInput(serializers.Serializer):
    fromAccountId = serializers.CharField(max_length=64)
    toAccountId = serializers.CharField(max_length=64)
    amountTmt = positive_amount()
    dateTime = serializers.CharField(max_length=50, required=False, allow_blank=True)
    note = serializers.CharField(max_length=1000, required=False, allow_blank=True)


@extend_schema(tags=["App: Accountant"], responses={200: OpenApiTypes.OBJECT})
class AccountsView(AccountantView):
    """Cashboxes and bank accounts of Tiger. USD accounts are outside the TMT totals."""

    def get(self, request):
        accounts, cash, bank = accounts_summary()
        rows = []
        for a in accounts:
            is_bank, dollars = a["kind"] == "bank", a["currency"] == "USD"
            rows.append(
                {
                    "id": a["code"],
                    "name": a["name"],
                    "code": a["code"],
                    "accountTypeLabel": ("Bank hasaby" if is_bank else "Nagt kassa")
                    + (" (USD)" if dollars else ""),
                    "category": a["kind"],
                    "branchName": a["bank"],
                    "balanceTmt": 0 if dollars else money(a["balance_tmt"]),
                    "balanceUsd": money(a["balance_usd"]) if dollars else 0,
                    "currency": a["currency"],
                    "lastActivityDate": day_text(a["last_date"]) if a["last_date"] else "",
                    "lastActivityAmountTmt": 0,
                    "lastActivityNote": "",
                    "status": "Aktiw",
                    "statusNote": f"{money(a['balance_usd'])} USD" if dollars else "",
                }
            )
        return Response(
            {
                "kpi": {
                    "total_balance_tmt": money(cash + bank),
                    "cash_register_tmt": money(cash),
                    # The app names two banks the company does not use; see `accounts`
                    "halkbank_tmt": 0,
                    "halkbank_number": "",
                    "senagat_tmt": 0,
                    "senagat_number": "",
                },
                "distribution": {
                    "bank_total_tmt": money(bank),
                    "bank_percent": share(bank, cash + bank),
                    "cash_total_tmt": money(cash),
                    "cash_percent": share(cash, cash + bank),
                },
                "accounts": rows,
            }
        )

    @extend_schema(request=None, responses={409: OpenApiTypes.OBJECT})
    def post(self, request):
        raise NotAvailable("Täze hasap diňe Logo Tiger-da açylýar.")


@extend_schema(tags=["App: Accountant"], responses={201: OpenApiTypes.OBJECT})
class TransferView(AccountantView):
    @extend_schema(request=TransferInput)
    def post(self, request):
        data = self.read(TransferInput)
        accounts = {a["code"]: a for a in get_money_accounts()}
        source, target = accounts.get(data["fromAccountId"]), accounts.get(data["toAccountId"])
        if source is None or target is None or source is target:
            raise serializers.ValidationError({"detail": "Iki dürli hasap saýlaň."})
        if source["currency"] != target["currency"]:
            raise serializers.ValidationError({"detail": "Hasaplaryň walýutasy birmeňzeş bolmaly."})
        entry = FinanceEntry.objects.create(
            kind=Kind.TRANSFER,
            amount=data["amountTmt"],
            description=data.get("note") or "Içki transfer",
            account=f"{source['code']} {source['name']}",
            to_account=f"{target['code']} {target['name']}",
            created_by=request.user,
        )
        return Response(
            {
                "success": True,
                "transferId": entry.code,
                "message": f"{entry.code} ýazyldy. Galyndy Logo Tiger-a girizilenden soň üýtgär.",
            },
            status=status.HTTP_201_CREATED,
        )


class RevenueInput(serializers.Serializer):
    productName = serializers.CharField(max_length=255)
    sellerName = serializers.CharField(max_length=255, required=False, allow_blank=True)
    customerName = serializers.CharField(max_length=255, required=False, allow_blank=True)
    customerPhone = serializers.CharField(max_length=50, required=False, allow_blank=True)
    paymentType = serializers.ChoiceField(choices=PAYMENT_TYPES)
    paymentLabel = serializers.CharField(max_length=100, required=False, allow_blank=True)
    amountTmt = positive_amount()


def order_revenue(order: Order) -> dict:
    cash = order.payment_method == PaymentMethod.CASH
    credit = order.payment_method == PaymentMethod.INSTALLMENT
    return {
        "id": f"order-{order.pk}",
        "orderCode": order.code,
        "dateTime": short_time(order.paid_at),
        "isToday": timezone.localtime(order.paid_at).date() == timezone.localdate(),
        "productName": product_label(order),
        "sellerName": display_name(order.seller),
        "customerName": order.customer_name,
        "customerPhone": format_phone(order.customer_phone),
        "paymentType": "Nagt" if cash else "Garaşaryna" if credit else "Karta",
        "paymentLabel": order.get_payment_method_display(),
        "amountTmt": money(order.amount),
        "status": WAITING,
    }


def entry_revenue(entry: FinanceEntry) -> dict:
    return {
        "id": f"app-{entry.pk}",
        "orderCode": entry.code,
        "dateTime": short_time(entry.created_at),
        "isToday": timezone.localtime(entry.created_at).date() == timezone.localdate(),
        "productName": entry.description,
        "sellerName": display_name(entry.created_by),
        "customerName": entry.counterparty,
        "customerPhone": "",
        "paymentType": entry.payment_type or "Nagt",
        "paymentLabel": entry.payment_type,
        "amountTmt": money(entry.amount),
        "status": WAITING,
    }


@extend_schema(tags=["App: Accountant"], responses={200: OpenApiTypes.OBJECT})
class SalesRevenueView(AccountantView):
    """This month's Tiger invoices, after app sales the operator has not entered yet."""

    def get(self, request):
        since, until = month_range()
        report = get_sales_dashboard(since, until)
        documents = get_sales_documents(since, until, limit=500)
        money_in = get_collections(since, until)
        orders = list(waiting_orders()[:200])
        waiting = [order_revenue(o) for o in orders] + [
            entry_revenue(e) for e in waiting_entries(Kind.INCOME)[:100]
        ]
        confirmed = [
            {
                "id": f"inv-{d['ref']}",
                "orderCode": d["code"],
                "dateTime": day_text(d["date"]),
                "isToday": d["date"] == until,
                "productName": d["product"]
                + (f" (+{d['line_count'] - 1})" if d["line_count"] > 1 else ""),
                "sellerName": d["seller"],
                "customerName": d["customer"],
                "customerPhone": format_phone(d["phone"]),
                # Tiger does not record on the invoice how it was paid
                "paymentType": "",
                "paymentLabel": "",
                "amountTmt": money(d["amount"]),
                "status": CONFIRMED,
            }
            for d in documents
        ]
        items = waiting + confirmed
        bonuses = MonthBonuses(this_month())
        bonus_by_code = {
            s.code: bonuses.of_seller(s).total for s in list_sellers(this_month())
        }
        sellers = [
            {
                "id": s["code"],
                "name": s["name"],
                "roleLabel": "Satyjy",
                "totalTmt": money(s["net_revenue"]),
                "ordersCount": s["invoice_count"],
                "bonusTmt": money(bonus_by_code.get(s["code"], 0)),
            }
            for s in report["by_salesperson"]
        ]
        total = report["summary"]["net_revenue"]
        in_work = sum(
            o.status not in (OrderStatus.INSTALLED, OrderStatus.COMPLETED) for o in orders
        )
        return Response(
            {
                "kpi": {
                    "monthly_total_tmt": money(total),
                    "monthly_orders_count": report["summary"]["invoice_count"],
                    "monthly_growth_pct": growth(since, until, total),
                    "cash_payments_tmt": money(money_in["cash"]),
                    "bank_card_payments_tmt": money(money_in["bank"]),
                    "completed_orders_count": report["summary"]["invoice_count"],
                    "in_progress_orders_count": in_work,
                },
                "tab_counts": {
                    "all": len(items),
                    "today": sum(i["isToday"] for i in items),
                    "month": len(items),
                    "pending": len(waiting),
                    "confirmed": len(confirmed),
                },
                "items": items,
                "sellers": sellers,
                "sellers_total_tmt": money(sum(s["totalTmt"] for s in sellers)),
                "sellers_total_orders": sum(s["ordersCount"] for s in sellers),
                "categories": [
                    {
                        "id": str(b["branch_nr"]),
                        "label": b["branch_name"],
                        "amountTmt": money(b["net_revenue"]),
                        "percent": share(b["net_revenue"], total),
                        "color": COLORS[n % len(COLORS)],
                    }
                    for n, b in enumerate(report["by_branch"])
                ],
                "tiger_status_note": f"{len(waiting)} satuw Logo Tiger-a girizilmeli"
                if waiting
                else "Ähli satuwlar Logo Tiger-da",
            }
        )


@extend_schema(tags=["App: Accountant"], responses={201: OpenApiTypes.OBJECT})
class RevenueView(AccountantView):
    @extend_schema(request=RevenueInput)
    def post(self, request):
        data = self.read(RevenueInput)
        entry = FinanceEntry.objects.create(
            kind=Kind.INCOME,
            amount=data["amountTmt"],
            description=data["productName"],
            counterparty=data.get("customerName", ""),
            payment_type=data["paymentType"],
            created_by=request.user,
        )
        return Response(
            {"success": True, "item": entry_revenue(entry)}, status=status.HTTP_201_CREATED
        )


class ExpenseInput(serializers.Serializer):
    category = serializers.ChoiceField(choices=GROUPS)
    supplier = serializers.CharField(max_length=255, required=False, allow_blank=True)
    accountLabel = serializers.CharField(max_length=255, required=False, allow_blank=True)
    amountTmt = positive_amount()
    description = serializers.CharField(max_length=2000, required=False, allow_blank=True)
    attachmentName = serializers.CharField(max_length=255, required=False, allow_blank=True)


def entry_expense(entry: FinanceEntry) -> dict:
    return {
        "id": f"app-{entry.pk}",
        "code": entry.code,
        "dateTime": short_time(entry.created_at),
        "isToday": timezone.localtime(entry.created_at).date() == timezone.localdate(),
        "description": entry.description or entry.category,
        "supplier": entry.counterparty,
        "accountLabel": entry.account,
        "category": entry.category if entry.category in GROUPS else OTHER,
        "amountTmt": money(entry.amount),
        "status": WAITING,
    }


@extend_schema(tags=["App: Accountant"], responses={200: OpenApiTypes.OBJECT})
class ExpensesView(AccountantView):
    """Running costs from Tiger with their real category names in the breakdown."""

    def get(self, request):
        since, until = month_range()
        rows = self.expenses(since, until)
        entries = waiting_entries(Kind.EXPENSE)
        if not self.sees_payroll:
            entries = entries.exclude(category=PAYROLL)
        waiting = [entry_expense(e) for e in entries[:100]]
        confirmed = [
            {
                "id": f"exp-{r['ref']}",
                "code": r["code"],
                "dateTime": day_text(r["date"]),
                "isToday": r["date"] == until,
                "description": " • ".join(filter(None, (r["category"], r["description"] or r["note"]))),
                "supplier": r["supplier"],
                "accountLabel": r["cashbox"] or "Kassadan däl",
                "category": r["group"],
                "amountTmt": money(r["amount"]),
                "status": CONFIRMED,
            }
            for r in rows
        ]
        items = waiting + confirmed
        total = sum(r["amount"] for r in rows)
        by_group = lambda group: sum(r["amount"] for r in rows if r["group"] == group)
        by_card: dict[str, float] = {}
        for r in rows:
            by_card[r["category"]] = by_card.get(r["category"], 0) + r["amount"]
        biggest = sorted(by_card.items(), key=lambda pair: pair[1], reverse=True)
        payroll, goods = by_group(PAYROLL), by_group(OTHER)
        return Response(
            {
                "kpi": {
                    "monthly_total_tmt": money(total),
                    "monthly_count": len(rows),
                    "plan_note": "" if self.sees_payroll else "Aýlyk tölegleri görkezilmeýär",
                    "materials_tmt": money(goods),
                    "opex_tmt": money(total - goods - payroll),
                    "payroll_tmt": money(payroll),
                },
                "hidden": [] if self.sees_payroll else ["payroll_tmt"],
                "tab_counts": {
                    "all": len(items),
                    "today": sum(i["isToday"] for i in items),
                    "month": len(items),
                    "pending": len(waiting),
                    "confirmed": len(confirmed),
                },
                "items": items,
                "breakdown": [
                    {
                        "id": str(n),
                        "label": label,
                        "amountTmt": money(amount),
                        "percent": share(amount, total),
                        "color": COLORS[n % len(COLORS)],
                    }
                    for n, (label, amount) in enumerate(biggest)
                ],
            }
        )

    @extend_schema(request=ExpenseInput, responses={201: OpenApiTypes.OBJECT})
    def post(self, request):
        data = self.read(ExpenseInput)
        entry = FinanceEntry.objects.create(
            kind=Kind.EXPENSE,
            amount=data["amountTmt"],
            description=data.get("description", ""),
            counterparty=data.get("supplier", ""),
            category=data["category"],
            account=data.get("accountLabel", ""),
            created_by=request.user,
        )
        return Response(
            {"success": True, "item": entry_expense(entry)}, status=status.HTTP_201_CREATED
        )


class PayrollView(AccountantView):
    read_access = (AccessKey.CASH_REGISTER, AccessKey.ACCOUNTING_PAYROLL)


DEPARTMENTS = {
    Panel.SATYJY: "Satyjylar",
    Panel.ELTIP_BERIJI: "Eltip beriji / Ussa",
}


def payroll_rows() -> list[dict]:
    """
    This month's salary accounts from Tiger. `advance` is everything paid out this month,
    so the amount left can be negative until the month's salary has been added in Tiger.
    The bonus is the app's own figure and is not part of the amount left: Tiger does not
    know it until the accountant adds it there.
    """
    people = {
        s.tiger_account_code: s
        for s in Staff.objects.exclude(tiger_account_code="").prefetch_related("roles")
    }
    asked: dict[str, Decimal] = {}
    for entry in waiting_entries(Kind.ADVANCE):
        asked[entry.staff_account] = asked.get(entry.staff_account, Decimal(0)) + entry.amount
    rows, bonuses = [], staff_bonuses(this_month())
    for row in get_payroll(*month_range()):
        staff = people.get(row["account_code"])
        panels = staff.get_panels() if staff else []
        department = next((DEPARTMENTS[p] for p in panels if p in DEPARTMENTS), "Kassa & Ofis")
        left = row["accrued"] - row["paid"]
        rows.append(
            {
                "id": row["account_code"],
                "fullName": row["name"],
                "position": ", ".join(r.name for r in staff.roles.all()) if staff else "",
                "employeeCode": row["account_code"],
                "department": department,
                "baseSalaryTmt": money(row["accrued"]),
                "bonusTmt": money(bonuses.get(staff.pk, 0)) if staff else 0,
                "advanceTmt": money(row["paid"]),
                "netPayTmt": money(left),
                "status": "Tölenen" if row["accrued"] and left <= 0 else WAITING,
                "waitingAdvanceTmt": money(asked.get(row["account_code"], 0)),
            }
        )
    return rows


@extend_schema(tags=["App: Accountant"], responses={200: OpenApiTypes.OBJECT})
class PayrollListView(PayrollView):
    def get(self, request):
        rows = payroll_rows()
        departments = [row["department"] for row in rows]
        total = lambda key: money(sum(row[key] for row in rows))
        return Response(
            {
                "kpi": {
                    "total_salary_tmt": total("baseSalaryTmt"),
                    "employees_count": len(rows),
                    "total_bonus_tmt": total("bonusTmt"),
                    "total_advance_tmt": total("advanceTmt"),
                    "net_remaining_tmt": total("netPayTmt"),
                },
                "tab_counts": {
                    "all": len(rows),
                    "sellers": departments.count("Satyjylar"),
                    "delivery": departments.count("Eltip beriji / Ussa"),
                    "office": departments.count("Kassa & Ofis"),
                    "pending": sum(row["status"] == WAITING for row in rows),
                },
                "approved": PayrollApproval.objects.filter(
                    month=timezone.localdate().replace(day=1)
                ).exists(),
                "employees": rows,
                "hrSheet": self.hr_sheet(),
                "rules": [],
            }
        )


    @staticmethod
    def hr_sheet() -> dict | None:
        """The month's KPI as HR sent it, or None."""
        sheet = KpiSheet.objects.filter(month=timezone.localdate().replace(day=1)).first()
        return sheet and {"sentAt": short_time(sheet.sent_at), "rows": sheet.rows}


@extend_schema(tags=["App: Accountant"], responses={200: OpenApiTypes.OBJECT})
class PayrollApproveView(PayrollView):
    """Records that the month was checked. It pays nobody."""

    @extend_schema(request=None)
    def post(self, request):
        rows, month = payroll_rows(), timezone.localdate().replace(day=1)
        if not rows:
            raise serializers.ValidationError({"detail": "Bu aý üçin aýlyk maglumaty ýok."})
        try:
            with transaction.atomic():
                PayrollApproval.objects.create(month=month, approved_by=request.user)
        except IntegrityError:
            raise serializers.ValidationError({"detail": "Bu aý eýýäm tassyklandy."}) from None
        return Response(
            {
                "success": True,
                "approvedCount": len(rows),
                "message": f"{month:%m.%Y} aýlygy barlandy. Töleg Logo Tiger-da geçirilýär.",
            }
        )


class AdvanceInput(serializers.Serializer):
    employeeId = serializers.CharField(max_length=50)
    amountTmt = positive_amount()
    reason = serializers.CharField(max_length=1000, required=False, allow_blank=True)


@extend_schema(tags=["App: Accountant"], responses={201: OpenApiTypes.OBJECT})
class PayrollAdvanceView(PayrollView):
    @extend_schema(request=AdvanceInput)
    def post(self, request):
        data = self.read(AdvanceInput)
        row = next((r for r in payroll_rows() if r["id"] == data["employeeId"]), None)
        if row is None:
            raise serializers.ValidationError({"employeeId": "Beýle işgär tapylmady."})
        entry = FinanceEntry.objects.create(
            kind=Kind.ADVANCE,
            amount=data["amountTmt"],
            description=data.get("reason") or "Awans",
            counterparty=row["fullName"],
            staff_account=row["id"],
            created_by=request.user,
        )
        row["waitingAdvanceTmt"] = money(Decimal(str(row["waitingAdvanceTmt"])) + entry.amount)
        return Response(
            {
                "success": True,
                "employee": row,
                "message": f"{row['fullName']}: {money(entry.amount)} TMT awans ýazyldy. "
                "Logo Tiger-a operator girizýär.",
            },
            status=status.HTTP_201_CREATED,
        )


class TaxInput(serializers.Serializer):
    title = serializers.CharField(max_length=255, required=False, allow_blank=True)
    period = serializers.CharField(max_length=100, required=False, allow_blank=True)
    amountTmt = serializers.DecimalField(
        max_digits=12, decimal_places=2, min_value=0, required=False
    )


def quarter_range() -> tuple[str, str, int]:
    today = timezone.localdate()
    quarter = (today.month - 1) // 3 + 1
    return today.replace(month=3 * quarter - 2, day=1).isoformat(), today.isoformat(), quarter


def filing_payload(filing: TaxFiling) -> dict:
    return {
        "id": str(filing.pk),
        "title": filing.title,
        "period": filing.period,
        "preparedDate": timezone.localtime(filing.filed_at).strftime("%d.%m.%Y"),
        "responsible": display_name(filing.filed_by),
        "statusLabel": "Tabşyryldy",
        "statusVariant": "success",
        "actionsLabel": "",
        "category": "tax",
        "tags": ["Salgyt"],
    }


@extend_schema(tags=["App: Accountant"], responses={200: OpenApiTypes.OBJECT})
class ReportsTaxView(AccountantView):
    """Taxes paid this quarter, from Tiger. The tax owed is not calculated: no rules are set."""

    def get(self, request):
        since, until, quarter = quarter_range()
        paid: dict[str, float] = {}
        for row in get_expenses(since, until, limit=5000):
            if row["category_code"] in TAX_CARDS:
                paid[row["category"]] = paid.get(row["category"], 0) + row["amount"]
        reports = [filing_payload(f) for f in TaxFiling.objects.select_related("filed_by")[:100]]
        year = until[:4]
        return Response(
            {
                "kpi": {
                    "period_label": f"{quarter}-nji çärýek {year}",
                    "period_sub": f"{day_text(since)} – {day_text(until)}",
                    "calculated_tax_tmt": 0,
                    "paid_tax_tmt": money(sum(paid.values())),
                    "readiness_label": "",
                },
                "tab_counts": {
                    "all": len(reports),
                    "tax": len(reports),
                    "financial": 0,
                    "statistics": 0,
                    "orders": 0,
                },
                "reports": reports,
                "tax_breakdown": [
                    {"id": str(n), "label": label, "sublabel": "Tölenen", "amountTmt": money(amount)}
                    for n, (label, amount) in enumerate(paid.items())
                ],
                "tax_total_tmt": money(sum(paid.values())),
                "tax_payment_note": "Logo Tiger-daky tölenen salgytlar",
                "tax_submitted": TaxFiling.objects.filter(filed_at__date__gte=since).exists(),
                "deadlines": [],
                "audit_note": "",
            }
        )


@extend_schema(tags=["App: Accountant"], responses={201: OpenApiTypes.OBJECT})
class TaxSubmitView(AccountantView):
    """A note that a declaration was handed in. Nothing is sent to the tax office."""

    @extend_schema(request=TaxInput)
    def post(self, request):
        data, (since, _, quarter) = self.read(TaxInput), quarter_range()
        period = data.get("period") or f"{quarter}-nji çärýek {since[:4]}"
        filing = TaxFiling.objects.create(
            title=data.get("title") or f"Salgyt deklarasiýasy, {period}",
            period=period,
            amount=data.get("amountTmt"),
            filed_by=request.user,
        )
        return Response(
            {
                "success": True,
                "report": filing_payload(filing),
                "message": f'"{filing.title}" tabşyryldy diýip bellenildi',
            },
            status=status.HTTP_201_CREATED,
        )


@extend_schema(tags=["App: Accountant"], responses={200: OpenApiTypes.OBJECT})
class ReportSendView(AccountantView):
    """Writes the month's figures to every Baslyk in the team chat."""

    @extend_schema(request=None)
    @transaction.atomic
    def post(self, request):
        since, until = month_range()
        sales = get_sales_dashboard(since, until)["summary"]
        expenses = self.expenses(since, until)
        _, cash, bank = accounts_summary()
        fmt = lambda value: f"{round(value):,}".replace(",", " ") + " TMT"
        note = "" if self.sees_payroll else " (aýlyksyz)"
        text = "\n".join(
            (
                f"Maliýe hasabaty, {day_text(since)} – {day_text(until)}",
                f"Satuw: {fmt(sales['net_revenue'])} ({sales['invoice_count']} faktura)",
                f"Çykdajy{note}: {fmt(sum(e['amount'] for e in expenses))}",
                f"Kassa: {fmt(cash)}, bank: {fmt(bank)}",
            )
        )
        send_to_bosses(request.user, text)
        return Response(
            {
                "success": True,
                "sentAt": short_time(timezone.now()),
                "message": "Hasabat Başlyga çatda ugradyldy",
            }
        )


@extend_schema(tags=["App: Accountant"], responses={200: OpenApiTypes.OBJECT})
class TigerSyncView(AccountantView):
    """
    Checks this month's app sales against Tiger: the invoice the operator named must exist
    and have the same total.
    """

    def get(self, request):
        orders = list(
            Order.objects.filter(status__in=PAID_STATUSES, paid_at__gte=start_of_month()).order_by(
                "-paid_at"
            )[:500]
        )
        totals = get_invoice_totals([o.tiger_fiche_no for o in orders if o.tiger_entered_at])
        records = []
        for order in orders:
            tiger = totals.get(order.tiger_fiche_no, 0) if order.tiger_entered_at else 0
            diff = float(order.amount) - tiger
            records.append(
                {
                    "id": str(order.pk),
                    "code": order.code,
                    "dateTime": short_time(order.paid_at),
                    "description": product_label(order),
                    "crmAmountTmt": money(order.amount),
                    "tigerAmountTmt": money(tiger),
                    "tigerId": order.tiger_fiche_no,
                    "diffTmt": money(diff),
                    "status": "Tapawut bar" if abs(diff) >= 0.01 else "Gabat gelýär",
                    "category": "sales",
                }
            )
        matched = sum(r["status"] == "Gabat gelýär" for r in records)
        entered = sum(o.tiger_entered_at is not None for o in orders)
        wrong = entered - matched
        app_total = sum(r["crmAmountTmt"] for r in records)
        tiger_total = sum(r["tigerAmountTmt"] for r in records)
        percent = share(matched, len(records)) if records else 100
        now = timezone.now()
        alerts = [f"{len(orders) - entered} satuw entek girizilmedi"] if len(orders) > entered else []
        if wrong:
            alerts.append(f"{wrong} satuwyň möçberi ýa-da faktura belgisi gabat gelmeýär")
        return Response(
            {
                "synced_percent": percent,
                "total_records": len(records),
                "reconciled_records": matched,
                "pending_records": len(orders) - entered,
                "last_sync_at": now.isoformat(),
                "status": "synced" if matched == len(records) else "pending",
                "kpi": {
                    "compared_count": len(records),
                    "matched_count": matched,
                    "accuracy_label": f"{percent}%",
                    "diff_tmt": money(app_total - tiger_total),
                    "last_sync_short": short_time(now),
                    "last_sync_exact": short_time(now),
                },
                "tab_counts": {
                    "all": len(records),
                    "sales": len(records),
                    "expenses": 0,
                    "inventory": 0,
                    "mismatched": len(records) - matched,
                },
                "connection": {
                    "online": True,
                    "status_pill": "Diňe okamak",
                    "api_server": "Logo Tiger",
                    "crm_total_tmt": money(app_total),
                    "tiger_total_tmt": money(tiger_total),
                    "diff_tmt": money(app_total - tiger_total),
                },
                "records": records,
                "categories": [
                    {
                        "id": "sales",
                        "label": "Satuwlar",
                        "valueLabel": f"{matched} / {len(records)}",
                        "percentLabel": f"{percent}%",
                    }
                ],
                "alerts": alerts,
            }
        )


@extend_schema(tags=["App: Accountant"], responses={200: OpenApiTypes.OBJECT})
class TigerCheckView(AccountantView):
    """"Force sync" and "test": both only prove that Tiger answers."""

    write_access = ()

    @extend_schema(request=None)
    def post(self, request):
        latency = tiger_latency_ms()
        return Response(
            {
                "success": True,
                "latencyMs": latency,
                "syncedAt": short_time(timezone.now()),
                "message": f"Logo Tiger jogap berýär ({latency} ms). Maglumat göni okalýar.",
            }
        )
