from datetime import date

from django.db.models import Q
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from api.v1.common.permissions import has_access, has_perm_code, has_role
from crm.enums import DeliveryStatus
from crm.models import Delivery, Lead
from tiger.client import TigerConnectionError
from tiger.services import get_recent_sales_invoices, get_sales_invoice_detail
from users.enums import AccessKey, Roles
from .serializers import DeliverySerializer, LeadSerializer


def _is_crm_manager(user) -> bool:
    return (
        getattr(user, "is_baslyk", False)
        or (
            has_role(user, Roles.KOMMERSIAL_DIREKTOR)
            and has_access(user, AccessKey.SALES_ORDERS)
        )
        or has_perm_code(user, "crm.change_lead", "crm.change_delivery")
    )


def _can_dispatch(user) -> bool:
    return (
        _is_crm_manager(user)
        or has_access(user, AccessKey.SALES_ORDERS)
        or has_perm_code(user, "crm.add_delivery", "crm.view_delivery")
    )


def _can_create_delivery(user) -> bool:
    return has_access(user, AccessKey.SALES_ORDERS, AccessKey.CREATE_EDIT) or has_perm_code(
        user, "crm.add_delivery"
    )


class LeadAccess(permissions.BasePermission):
    """Leads belong to sales: reading needs salesOrders, saving also needs createEdit."""

    message = "Permission denied."

    def has_permission(self, request, view):
        user = request.user
        if request.method in permissions.SAFE_METHODS:
            return has_access(user, AccessKey.SALES_ORDERS) or has_perm_code(
                user, "crm.view_lead", "crm.add_lead", "crm.change_lead", "crm.delete_lead"
            )
        if request.method == "DELETE":
            return has_access(user, AccessKey.SALES_ORDERS, AccessKey.DELETE_DATA) or has_perm_code(
                user, "crm.delete_lead"
            )
        return has_access(user, AccessKey.SALES_ORDERS, AccessKey.CREATE_EDIT) or has_perm_code(
            user, "crm.add_lead", "crm.change_lead"
        )


class DeliveryAccess(permissions.BasePermission):
    """Editing needs createEdit and deleting needs deleteData; pickup/deliver are separate."""

    message = "Permission denied."

    def has_permission(self, request, view):
        user = request.user
        if view.action in ("update", "partial_update"):
            return has_access(user, AccessKey.CREATE_EDIT) or has_perm_code(
                user, "crm.change_delivery"
            )
        if view.action == "destroy":
            return has_access(user, AccessKey.DELETE_DATA) or has_perm_code(
                user, "crm.delete_delivery"
            )
        return True


def _can_move_delivery(user, delivery: Delivery) -> bool:
    return _is_crm_manager(user) or delivery.assigned_staff.filter(id=user.id).exists()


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
    return max(min_val, min(int(value), max_val))


class LeadViewSet(viewsets.ModelViewSet):
    queryset = Lead.objects.all()
    serializer_class = LeadSerializer
    permission_classes = (permissions.IsAuthenticated, LeadAccess)

    def get_queryset(self):
        user = self.request.user
        qs = Lead.objects.select_related("assigned_to", "created_by")
        if not _is_crm_manager(user):
            qs = qs.filter(Q(assigned_to=user) | Q(created_by=user))

        stage = self.request.query_params.get("stage")
        if stage:
            qs = qs.filter(stage=stage)

        source = self.request.query_params.get("source")
        if source:
            qs = qs.filter(source=source)

        search = (self.request.query_params.get("search") or "").strip()
        if search:
            qs = qs.filter(
                Q(name__icontains=search)
                | Q(phone__icontains=search)
                | Q(company_name__icontains=search)
                | Q(tiger_client_code__icontains=search)
            )
        return qs

    def perform_create(self, serializer):
        assigned_to = serializer.validated_data.get("assigned_to") or self.request.user
        serializer.save(
            assigned_to=assigned_to,
            created_by=self.request.user,
            updated_by=self.request.user,
        )

    def perform_update(self, serializer):
        serializer.save(updated_by=self.request.user)

    def perform_destroy(self, instance):
        instance.updated_by = self.request.user
        instance.save(update_fields=["updated_by", "updated_at"])
        instance.delete()


class TigerInvoiceListView(APIView):
    """Live read-only list of recent Logo Tiger sales invoices for 1-click delivery dispatch."""

    permission_classes = (permissions.IsAuthenticated,)

    @extend_schema(
        operation_id="v1_crm_tiger_invoices_list",
        tags=["CRM Deliveries"],
        summary="List recent Logo Tiger sales invoices with delivery dispatch status",
        parameters=[
            OpenApiParameter("date_from", OpenApiTypes.DATE, description="Start date (YYYY-MM-DD)"),
            OpenApiParameter("date_to", OpenApiTypes.DATE, description="End date (YYYY-MM-DD)"),
            OpenApiParameter("search", OpenApiTypes.STR, description="Search fiche_no, client code, name, or phone"),
            OpenApiParameter("branch", OpenApiTypes.INT, description="Branch number (0, 1, 2)"),
            OpenApiParameter("limit", OpenApiTypes.INT, description="Max rows (1..200, default 50)"),
            OpenApiParameter("offset", OpenApiTypes.INT, description="Offset for pagination"),
        ],
        responses={200: OpenApiTypes.OBJECT},
    )
    def get(self, request):
        if not _can_dispatch(request.user):
            return Response({"detail": "Permission denied."}, status=status.HTTP_403_FORBIDDEN)
        try:
            date_from = _parse_iso_date(request.query_params.get("date_from"))
            date_to = _parse_iso_date(request.query_params.get("date_to"))
            search = (request.query_params.get("search") or "").strip() or None
            branch_param = request.query_params.get("branch")
            branch = int(branch_param) if branch_param not in (None, "") else None
            limit = _parse_int(request.query_params.get("limit"), 50, min_val=1, max_val=200)
            offset = _parse_int(request.query_params.get("offset"), 0, min_val=0, max_val=100000)
            invoices = get_recent_sales_invoices(
                date_from=date_from,
                date_to=date_to,
                search=search,
                branch=branch,
                limit=limit,
                offset=offset,
            )
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except TigerConnectionError:
            return Response(
                {"detail": "Logo Tiger database is temporarily unavailable."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        refs = [inv["invoice_ref"] for inv in invoices]
        existing = {
            d.tiger_invoice_ref: (d.id, d.status)
            for d in Delivery.objects.filter(tiger_invoice_ref__in=refs)
        }
        for inv in invoices:
            deliv = existing.get(inv["invoice_ref"])
            inv["delivery_id"] = deliv[0] if deliv else None
            inv["delivery_status"] = deliv[1] if deliv else None

        return Response({"count": len(invoices), "results": invoices}, status=status.HTTP_200_OK)


class TigerInvoiceDetailView(APIView):
    """Fetch a single Logo Tiger sales invoice header + live line items."""

    permission_classes = (permissions.IsAuthenticated,)

    @extend_schema(
        operation_id="v1_crm_tiger_invoices_retrieve",
        tags=["CRM Deliveries"],
        summary="Get a Logo Tiger sales invoice with exact line items",
        responses={200: OpenApiTypes.OBJECT, 404: OpenApiTypes.OBJECT},
    )
    def get(self, request, invoice_ref: int):
        is_assigned_driver = Delivery.objects.filter(
            tiger_invoice_ref=invoice_ref, assigned_staff=request.user
        ).exists()
        if not (_can_dispatch(request.user) or is_assigned_driver):
            return Response({"detail": "Permission denied."}, status=status.HTTP_403_FORBIDDEN)
        try:
            detail = get_sales_invoice_detail(invoice_ref)
        except TigerConnectionError:
            return Response(
                {"detail": "Logo Tiger database is temporarily unavailable."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        if detail is None:
            return Response({"detail": "Logo Tiger invoice not found."}, status=status.HTTP_404_NOT_FOUND)
        delivery = Delivery.objects.filter(tiger_invoice_ref=invoice_ref).first()
        detail["delivery_id"] = delivery.id if delivery else None
        detail["delivery_status"] = delivery.status if delivery else None
        return Response(detail, status=status.HTTP_200_OK)


class DeliveryViewSet(viewsets.ModelViewSet):
    queryset = Delivery.objects.all()
    serializer_class = DeliverySerializer
    permission_classes = (permissions.IsAuthenticated, DeliveryAccess)

    def get_queryset(self):
        user = self.request.user
        qs = Delivery.objects.select_related("created_by").prefetch_related("assigned_staff")

        sees_all = _is_crm_manager(user) or (
            has_role(user, Roles.OPERATOR_TIGER) and has_access(user, AccessKey.SALES_ORDERS)
        )
        if not sees_all:
            qs = qs.filter(Q(assigned_staff=user) | Q(created_by=user)).distinct()

        status_param = self.request.query_params.get("status")
        if status_param:
            qs = qs.filter(status=status_param)

        search = (self.request.query_params.get("search") or "").strip()
        if search:
            qs = qs.filter(
                Q(tiger_fiche_no__icontains=search)
                | Q(customer_name__icontains=search)
                | Q(customer_phone__icontains=search)
                | Q(delivery_address__icontains=search)
            )
        return qs

    def create(self, request, *args, **kwargs):
        if not _can_create_delivery(request.user):
            return Response({"detail": "Permission denied."}, status=status.HTTP_403_FORBIDDEN)
        return super().create(request, *args, **kwargs)

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        data = self.get_serializer(instance).data
        try:
            detail = get_sales_invoice_detail(instance.tiger_invoice_ref)
            data["items"] = detail["items"] if detail else []
            data["invoice_total"] = detail["net_total"] if detail else None
        except TigerConnectionError:
            data["items"] = []
            data["invoice_total"] = None
        return Response(data, status=status.HTTP_200_OK)

    def perform_create(self, serializer):
        data = serializer.validated_data
        extra = {"created_by": self.request.user, "updated_by": self.request.user}

        # Auto-fill customer & fiche metadata from Logo Tiger if not explicitly provided
        if not data.get("tiger_fiche_no") or not data.get("customer_name"):
            try:
                inv = get_sales_invoice_detail(data["tiger_invoice_ref"])
            except TigerConnectionError:
                inv = None
            if inv:
                if not data.get("tiger_fiche_no"):
                    extra["tiger_fiche_no"] = inv["fiche_no"]
                if not data.get("customer_name"):
                    extra["customer_name"] = inv["client_name"]
                if not data.get("customer_phone"):
                    extra["customer_phone"] = inv["client_phone"]
                if not data.get("delivery_address"):
                    extra["delivery_address"] = inv["client_address"]
                if data.get("warehouse_nr") is None and inv.get("items"):
                    extra["warehouse_nr"] = inv["items"][0]["warehouse_nr"]

        serializer.save(**extra)

    def perform_update(self, serializer):
        serializer.save(updated_by=self.request.user)

    def perform_destroy(self, instance):
        instance.updated_by = self.request.user
        instance.save(update_fields=["updated_by", "updated_at"])
        instance.delete()

    @action(detail=True, methods=["post"])
    def pickup(self, request, pk=None):
        delivery = self.get_object()
        if not _can_move_delivery(request.user, delivery):
            return Response({"detail": "Permission denied."}, status=status.HTTP_403_FORBIDDEN)
        if delivery.status in (DeliveryStatus.DELIVERED, DeliveryStatus.CANCELLED):
            return Response(
                {"detail": f"Cannot mark picked up when status is '{delivery.status}'."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        delivery.mark_picked_up(user=request.user)
        return Response(self.get_serializer(delivery).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"])
    def deliver(self, request, pk=None):
        delivery = self.get_object()
        if not _can_move_delivery(request.user, delivery):
            return Response({"detail": "Permission denied."}, status=status.HTTP_403_FORBIDDEN)
        if delivery.status == DeliveryStatus.CANCELLED:
            return Response(
                {"detail": "Cannot deliver a cancelled dispatch."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        delivery.mark_delivered(user=request.user)
        return Response(self.get_serializer(delivery).data, status=status.HTTP_200_OK)
