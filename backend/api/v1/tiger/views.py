from datetime import date

from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from api.v1.common.permissions import IsBaslyk
from tiger.client import TigerConnectionError
from tiger.services import (
    get_alerts,
    get_cashflow_dashboard,
    get_client_balances,
    get_sales_dashboard,
    get_stock_list,
)


def _parse_iso_date(value: str | None) -> str | None:
    if not value:
        return None
    date.fromisoformat(value)
    return value


def _parse_int(
    value: str | None, default: int | None = None, *, min_val: int = 0, max_val: int = 200
) -> int | None:
    if value is None or value == "":
        return default
    parsed = int(value)
    return max(min_val, min(parsed, max_val))


class BaseTigerView(APIView):
    permission_classes = (IsBaslyk,)

    def handle_exception(self, exc):
        if isinstance(exc, TigerConnectionError):
            return Response(
                {"detail": "Logo Tiger database is temporarily unavailable."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        if isinstance(exc, ValueError):
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return super().handle_exception(exc)


class CashflowDashboardView(BaseTigerView):
    required_permissions = ("tiger.view_cashflow",)

    @extend_schema(
        tags=["Logo Tiger (Baslyk Only)"],
        summary="Cashflow dashboard & active cashboxes",
        parameters=[
            OpenApiParameter("date_from", OpenApiTypes.DATE, description="Start date (YYYY-MM-DD)"),
            OpenApiParameter("date_to", OpenApiTypes.DATE, description="End date (YYYY-MM-DD)"),
        ],
        responses={200: OpenApiTypes.OBJECT},
    )
    def get(self, request):
        date_from = _parse_iso_date(request.query_params.get("date_from"))
        date_to = _parse_iso_date(request.query_params.get("date_to"))
        data = get_cashflow_dashboard(date_from=date_from, date_to=date_to)
        return Response(data, status=status.HTTP_200_OK)


class SalesDashboardView(BaseTigerView):
    required_permissions = ("tiger.view_sales",)

    @extend_schema(
        tags=["Logo Tiger (Baslyk Only)"],
        summary="Sales revenue, returns, branches & top salespeople",
        parameters=[
            OpenApiParameter("date_from", OpenApiTypes.DATE, description="Start date (YYYY-MM-DD)"),
            OpenApiParameter("date_to", OpenApiTypes.DATE, description="End date (YYYY-MM-DD)"),
            OpenApiParameter("branch", OpenApiTypes.INT, description="Branch number (0=Merkez, 1=Coganly, 2=Balkan)"),
        ],
        responses={200: OpenApiTypes.OBJECT},
    )
    def get(self, request):
        date_from = _parse_iso_date(request.query_params.get("date_from"))
        date_to = _parse_iso_date(request.query_params.get("date_to"))
        branch_param = request.query_params.get("branch")
        branch = int(branch_param) if branch_param not in (None, "") else None
        data = get_sales_dashboard(date_from=date_from, date_to=date_to, branch=branch)
        return Response(data, status=status.HTTP_200_OK)


class StockListView(BaseTigerView):
    required_permissions = ("tiger.view_stock",)

    @extend_schema(
        tags=["Logo Tiger (Baslyk Only)"],
        summary="Live product stock & prices across all 14 warehouses",
        parameters=[
            OpenApiParameter("search", OpenApiTypes.STR, description="Search item code, name, or barcode"),
            OpenApiParameter("warehouse", OpenApiTypes.INT, description="Warehouse number (0..28)"),
            OpenApiParameter("in_stock_only", OpenApiTypes.BOOL, description="Filter items with onhand > 0"),
            OpenApiParameter("limit", OpenApiTypes.INT, description="Max rows (1..200, default 50)"),
            OpenApiParameter("offset", OpenApiTypes.INT, description="Offset for pagination"),
        ],
        responses={200: OpenApiTypes.OBJECT},
    )
    def get(self, request):
        search = (request.query_params.get("search") or "").strip() or None
        wh_param = request.query_params.get("warehouse")
        warehouse = int(wh_param) if wh_param not in (None, "") else None
        in_stock_only = (request.query_params.get("in_stock_only") or "").lower() in ("1", "true", "yes")
        limit = _parse_int(request.query_params.get("limit"), 50, min_val=1, max_val=200)
        offset = _parse_int(request.query_params.get("offset"), 0, min_val=0, max_val=100000)
        data = get_stock_list(
            search=search,
            warehouse=warehouse,
            in_stock_only=in_stock_only,
            limit=limit,
            offset=offset,
        )
        return Response(data, status=status.HTTP_200_OK)


class ClientBalancesView(BaseTigerView):
    required_permissions = ("tiger.view_clients",)

    @extend_schema(
        tags=["Logo Tiger (Baslyk Only)"],
        summary="Customer receivables & supplier payables (TMT & USD)",
        parameters=[
            OpenApiParameter("type", OpenApiTypes.STR, enum=["all", "customer", "supplier"], description="Account type"),
            OpenApiParameter("search", OpenApiTypes.STR, description="Search code, name, or phone"),
            OpenApiParameter("non_zero_only", OpenApiTypes.BOOL, description="Only non-zero balances (default true)"),
            OpenApiParameter("limit", OpenApiTypes.INT, description="Max rows (1..200, default 50)"),
            OpenApiParameter("offset", OpenApiTypes.INT, description="Offset for pagination"),
        ],
        responses={200: OpenApiTypes.OBJECT},
    )
    def get(self, request):
        search = (request.query_params.get("search") or "").strip() or None
        client_type = (request.query_params.get("type") or "all").lower()
        if client_type not in ("all", "customer", "supplier"):
            raise ValueError("Invalid 'type' parameter (expected: all, customer, supplier).")
        non_zero_param = (request.query_params.get("non_zero_only") or "true").lower()
        non_zero_only = non_zero_param in ("1", "true", "yes")
        limit = _parse_int(request.query_params.get("limit"), 50, min_val=1, max_val=200)
        offset = _parse_int(request.query_params.get("offset"), 0, min_val=0, max_val=100000)
        data = get_client_balances(
            search=search,
            client_type=client_type,
            non_zero_only=non_zero_only,
            limit=limit,
            offset=offset,
        )
        return Response(data, status=status.HTTP_200_OK)


class AlertsView(BaseTigerView):
    required_permissions = ("tiger.view_alerts",)

    @extend_schema(
        tags=["Logo Tiger (Baslyk Only)"],
        summary="Negative stock & cashbox accounting audit alerts",
        parameters=[
            OpenApiParameter("limit", OpenApiTypes.INT, description="Max rows per section (1..200, default 50)"),
        ],
        responses={200: OpenApiTypes.OBJECT},
    )
    def get(self, request):
        limit = _parse_int(request.query_params.get("limit"), 50, min_val=1, max_val=200)
        data = get_alerts(limit=limit)
        return Response(data, status=status.HTTP_200_OK)
