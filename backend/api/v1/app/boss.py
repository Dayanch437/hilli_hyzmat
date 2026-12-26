"""Baslyk management center: roles, permission switches, employees, home page layout."""

from django.db import transaction
from django.db.models import Q
from django.http import Http404
from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from api.v1.common.permissions import IsBaslyk
from api.v1.users.serializers import (
    generate_temporary_password,
    validate_access_map,
    validate_unique_phone,
)
from users.enums import AccessKey, Panel, Roles
from users.models import Role, Staff, clean_access
from users.phones import format_phone

from .auth import PANEL_TITLES, display_name

# The app has fixed ids for its built-in roles. Both driver roles share one panel there.
APP_ROLES = {
    "role-boss": (Roles.BASLYK,),
    "role-kommersiya": (Roles.KOMMERSIAL_DIREKTOR,),
    "role-logistikacy": (Roles.LOGISTIKACY,),
    "role-skladcy": (Roles.SKLADCY,),
    "role-satyjy": (Roles.SATYJY,),
    "role-kassir": (Roles.KASSIR,),
    "role-buhgalter": (Roles.BASH_BUGALTER,),
    "role-eltip": (Roles.SURUJI, Roles.YUKCI),
    "role-hr": (Roles.ISGARLER_BOLUMI,),
    "role-tiger-operator": (Roles.OPERATOR_TIGER,),
    "role-upjuncilik": (Roles.SATYN_ALMA,),
}
APP_ID_BY_NAME = {name: app_id for app_id, names in APP_ROLES.items() for name in names}

DEFAULT_WIDGETS = {
    "salesChart": True,
    "gpsMap": True,
    "attendanceTable": True,
    "directivesBox": True,
    "profitKpi": True,
    "hrVacancies": False,
}
DEFAULT_CHART = "bar"


def role_app_id(role: Role) -> str:
    return APP_ID_BY_NAME.get(role.name) or f"role-{role.pk}"


def find_roles(role_id: str) -> list[Role]:
    """Backend roles behind an app role id (two for drivers, otherwise one)."""
    if role_id in APP_ROLES:
        roles = list(Role.objects.filter(name__in=APP_ROLES[role_id]).order_by("name"))
    else:
        pk = role_id.removeprefix("role-")
        roles = list(Role.objects.filter(pk=pk)) if pk.isdecimal() else []
    if not roles:
        raise Http404
    return roles


def role_payload(roles: list[Role]) -> dict:
    role = roles[0]
    app_id = role_app_id(role)
    is_boss = role.name == Roles.BASLYK
    access = dict.fromkeys(AccessKey.values, True) if is_boss else clean_access(role.access)
    staff = {s.pk: s for r in roles for s in r.staff_members.all() if s.is_active}
    summary = f"{len(staff)} işgär"
    if len(staff) == 1:
        summary += f" ({display_name(next(iter(staff.values())))})"
    payload = {
        "id": app_id,
        "name": PANEL_TITLES.get(role.panel, role.name) if app_id in APP_ROLES else role.name,
        "staffSummary": summary,
        "grantedCount": sum(access.values()),
        "totalPermissions": len(access),
        "enabled": is_boss or any(r.is_enabled for r in roles),
        "isCustom": not role.is_system,
        "isCore": role.is_system,
        "permissions": access,
    }
    if role.panel:
        payload["roleKey"] = role.panel
    return payload


def list_roles() -> list[dict]:
    groups: dict[str, list[Role]] = {}
    for role in Role.objects.prefetch_related("staff_members").order_by("name"):
        groups.setdefault(role_app_id(role), []).append(role)
    order = {app_id: i for i, app_id in enumerate(APP_ROLES)}
    # Baslyk's own roles first, then the app's panels, then roles without a panel
    keys = sorted(
        groups, key=lambda k: (0 if not groups[k][0].is_system else 1, order.get(k, len(order)))
    )
    return [role_payload(groups[key]) for key in keys]


def employee_payload(staff: Staff) -> dict:
    roles = list(staff.roles.all())
    main = next((r for r in roles if r.panel), roles[0] if roles else None)
    payload = {
        "id": str(staff.pk),
        "authUserId": str(staff.pk),
        "fullName": display_name(staff),
        "phone": format_phone(staff.phone_number),
        "roleLabel": ", ".join(r.name for r in roles),
        "roleKey": main.panel if main else "",
        "accentPill": bool(main and main.panel == Panel.KOMMERSIYA_DIR),
        "active": staff.is_active,
        "mustChangePassword": staff.must_change_password,
    }
    if staff.access_override is not None:
        payload["permissionsOverride"] = clean_access(staff.access_override)
    return payload


def employees():
    """Everyone except Baslyk accounts, which this screen must not be able to lock out."""
    return (
        Staff.objects.exclude(is_superuser=True)
        .exclude(roles__name=Roles.BASLYK)
        .prefetch_related("roles")
        .order_by("first_name", "last_name", "id")
    )


class PermissionsInput(serializers.Serializer):
    permissions = serializers.JSONField()

    def validate_permissions(self, value):
        return clean_access(validate_access_map(value))


class RoleInput(PermissionsInput):
    name = serializers.CharField(max_length=255)
    clonedFromId = serializers.CharField(required=False)

    def validate_name(self, value):
        if Role.objects.filter(name__iexact=value).exists():
            raise serializers.ValidationError("Bu atda rol eýýäm bar.")
        return value


class EnabledInput(serializers.Serializer):
    enabled = serializers.BooleanField()


class ActiveInput(serializers.Serializer):
    active = serializers.BooleanField()


class EmployeeInput(serializers.Serializer):
    fullName = serializers.CharField(max_length=300)
    phone = serializers.CharField(max_length=30)
    roleKey = serializers.ChoiceField(choices=[p for p in Panel.values if p != Panel.BOSS])
    roleLabel = serializers.CharField(required=False, allow_blank=True)

    def validate_phone(self, value):
        phone = validate_unique_phone(value)
        if not (phone.startswith("+993") and len(phone) == 12):
            raise serializers.ValidationError("Telefon belgisini dogry giriziň: +993 65 12-34-56")
        if Staff.objects.filter(username=phone.lstrip("+")).exists():
            raise serializers.ValidationError("Bu telefon belgili işgär eýýäm bar.")
        return phone


class WidgetsInput(serializers.Serializer):
    salesChart = serializers.BooleanField(required=False)
    gpsMap = serializers.BooleanField(required=False)
    attendanceTable = serializers.BooleanField(required=False)
    directivesBox = serializers.BooleanField(required=False)
    profitKpi = serializers.BooleanField(required=False)
    hrVacancies = serializers.BooleanField(required=False)


class DashboardConfigInput(serializers.Serializer):
    chartType = serializers.ChoiceField(choices=("bar", "line", "pie"), required=False)
    widgets = WidgetsInput(required=False)


@extend_schema(tags=["App: Başlyk"], responses={200: OpenApiTypes.OBJECT})
class BossView(APIView):
    permission_classes = (IsBaslyk,)

    def read(self, serializer_class) -> dict:
        serializer = serializer_class(data=self.request.data)
        serializer.is_valid(raise_exception=True)
        return serializer.validated_data

    def editable_roles(self, role_id: str) -> list[Role]:
        roles = find_roles(role_id)
        if roles[0].name == Roles.BASLYK:
            raise serializers.ValidationError({"detail": "Başlyk rolyny üýtgedip bolmaýar."})
        return roles


class RoleListView(BossView):
    def get(self, request):
        return Response(list_roles())

    @extend_schema(request=RoleInput, responses={201: OpenApiTypes.OBJECT})
    def post(self, request):
        data = self.read(RoleInput)
        # A copy opens the same panel as its source; a brand-new role has none yet
        panel = find_roles(data["clonedFromId"])[0].panel if data.get("clonedFromId") else ""
        if panel == Panel.BOSS:
            raise serializers.ValidationError({"detail": "Başlyk rolyny kopiýalap bolmaýar."})
        role = Role.objects.create(name=data["name"], panel=panel, access=data["permissions"])
        return Response(
            {"success": True, "role": role_payload([role])}, status=status.HTTP_201_CREATED
        )


class RoleDetailView(BossView):
    def delete(self, request, role_id: str):
        role = find_roles(role_id)[0]
        if role.is_system:
            raise serializers.ValidationError({"detail": "Esasy ulgam rollaryny pozup bolmaýar."})
        if role.staff_members.exists():
            raise serializers.ValidationError({"detail": "Ilki bu roldaky işgärleri geçiriň."})
        role.delete()
        return Response({"success": True, "id": role_id})


class RoleToggleView(BossView):
    @extend_schema(request=EnabledInput)
    def patch(self, request, role_id: str):
        enabled = self.read(EnabledInput)["enabled"]
        ids = [role.pk for role in self.editable_roles(role_id)]
        Role.objects.filter(pk__in=ids).update(is_enabled=enabled)
        return Response({"success": True, "id": role_id, "enabled": enabled})


class RolePermissionsView(BossView):
    @extend_schema(request=PermissionsInput)
    def put(self, request, role_id: str):
        access = self.read(PermissionsInput)["permissions"]
        ids = [role.pk for role in self.editable_roles(role_id)]
        Role.objects.filter(pk__in=ids).update(access=access)
        return Response({"success": True, "id": role_id, "permissions": access})


class EmployeeListView(BossView):
    @extend_schema(parameters=[OpenApiParameter("search", OpenApiTypes.STR)])
    def get(self, request):
        qs = employees()
        for word in (request.query_params.get("search") or "").split():
            qs = qs.filter(
                Q(first_name__icontains=word)
                | Q(last_name__icontains=word)
                | Q(username__icontains=word)
                | Q(phone_number__icontains=word)
                | Q(roles__name__icontains=word)
            )
        return Response([employee_payload(staff) for staff in qs.distinct()])

    @extend_schema(request=EmployeeInput, responses={201: OpenApiTypes.OBJECT})
    @transaction.atomic
    def post(self, request):
        data = self.read(EmployeeInput)
        names = [n for ns in APP_ROLES.values() for n in ns]
        role = Role.objects.filter(panel=data["roleKey"], name__in=names).order_by("name").first()
        if role is None:
            raise serializers.ValidationError({"roleKey": "Bu panel üçin rol tapylmady."})
        first, _, last = data["fullName"].partition(" ")
        password = generate_temporary_password()
        staff = Staff.objects.create_user(
            username=data["phone"].lstrip("+"),
            password=password,
            first_name=first[:150],
            last_name=last.strip()[:150],
            phone_number=data["phone"],
            must_change_password=True,
        )
        staff.roles.add(role)
        return Response(
            {
                "success": True,
                "employee": employee_payload(staff),
                # Shown once: only the hash is stored
                "temporaryPassword": password,
            },
            status=status.HTTP_201_CREATED,
        )


class EmployeeToggleView(BossView):
    @extend_schema(request=ActiveInput)
    def patch(self, request, pk: int):
        active = self.read(ActiveInput)["active"]
        staff = get_object_or_404(employees(), pk=pk)
        staff.is_active = active
        staff.save(update_fields=["is_active"])
        return Response({"success": True, "id": str(pk), "active": active})


class EmployeePermissionsView(BossView):
    @extend_schema(request=PermissionsInput)
    def put(self, request, pk: int):
        access = self.read(PermissionsInput)["permissions"]
        staff = get_object_or_404(employees(), pk=pk)
        staff.access_override = access
        staff.save(update_fields=["access_override"])
        return Response({"success": True, "id": str(pk), "permissions": access})


class DashboardConfigView(BossView):
    @staticmethod
    def payload(staff: Staff) -> dict:
        saved = staff.dashboard_config or {}
        return {
            "chartType": saved.get("chartType", DEFAULT_CHART),
            "widgets": {**DEFAULT_WIDGETS, **saved.get("widgets", {})},
        }

    def get(self, request):
        return Response(self.payload(request.user))

    @extend_schema(request=DashboardConfigInput)
    def patch(self, request):
        data = self.read(DashboardConfigInput)
        config = self.payload(request.user)
        config["chartType"] = data.get("chartType", config["chartType"])
        config["widgets"].update(data.get("widgets", {}))
        request.user.dashboard_config = config
        request.user.save(update_fields=["dashboard_config"])
        return Response(config)
