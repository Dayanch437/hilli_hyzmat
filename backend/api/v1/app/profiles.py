"""Profile, settings and bonus pages of the seller, cashier, warehouse and driver."""

from django.db.models import Sum
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.response import Response

from api.v1.common.permissions import has_access
from api.v1.users.serializers import validate_unique_phone
from crm.enums import OrderStatus
from crm.models import DiscountRequest, Order, PriceChange, SalesTarget
from hr.models import Candidate, EmployeeFile
from logistics.models import Shipment
from purchasing.models import PurchaseOrder, PurchasePayment, PurchaseSettings
from users.enums import AccessKey, Panel
from users.models import Staff
from users.phones import format_phone

from .auth import PANEL_TITLES, display_name
from .common import AppView, PanelAccess, money, short_time
from .discounts import DIRECTOR_LIMIT
from .seller import STAGE_LABELS, start_of_month
from .sellers import find_seller, month_label, own_plan, short_name, this_month

LANGUAGES = ("Türkmençe (TM)", "Rusça (RU)")

SETTINGS = {
    Panel.KASSIR: {
        "registerPoint": "",
        "receiptPrinter": "",
        "posTerminal": "",
        "language": LANGUAGES[0],
        "autoPrintReceipt": False,
        "autoTigerSync": False,
        "soundAlertOnPending": True,
        "whatsappZReportToBoss": False,
        "twoFactorEnabled": False,
        "theme": "light",
        "hotkeysEnabled": True,
    },
    Panel.SKLADCY: {
        "selectedWarehouse": "",
        "minStockWarning": "",
        "zoneLayout": "",
        "scannerMode": "",
        "labelPrinter": "",
        "autoPrintBarcodeOnInbound": False,
        "autoPrepareWaybillOnLoad": False,
        "notifyTigerOnLowStock": False,
        "twoFactorWhatsapp": False,
        "autoSyncWaybills": False,
        "syncEvery15Min": False,
    },
    Panel.BUHGALTER: {
        "finance": {
            "baseCurrency": "TMT",
            "fiscalYearStart": "",
            "taxMethod": "",
            "payrollDay": "",
            "autoPushTiger": False,
            "autoSendCashier": False,
            "alertPendingPayments": True,
        },
        "notifications": {
            "newSalePayment": True,
            "newExpenseRequest": True,
            "payrollApproval": True,
            "tigerDisbalanceAlert": True,
        },
    },
    Panel.HR: {
        "workSchedule": {"dailyHours": "", "lateGracePeriod": "", "tabelApprovalDay": ""},
        "contractsAndLeave": {
            "annualLeaveDays": "",
            "probationPeriod": "",
            "autoGenerateContract": False,
            "autoNotifyBossOnLeave": False,
            "autoWhatsappLateAlert": False,
        },
        "notifications": {
            "smsOnNewLeave": False,
            "emailOnNewResume": False,
            "soundOnDailyTabel": True,
        },
    },
    Panel.KOMMERSIYA_DIR: {
        "mainPriceList": "",
        "maxSellerDiscount": "",
        "vipDiscountRule": "",
        "monthlyPlanSplit": "",
        "bonusRule": "",
        "autoApprovalOnLimitExceed": False,
        "alertBelow85Plan": False,
        "autoSyncPriceListToErp": False,
        "twoFactorWhatsApp": False,
        "erpSyncEvery15Min": False,
        "erpAutoUpdatePriceList": False,
    },
    Panel.ELTIP_BERIJI: {
        "navigation": {
            "defaultNavApp": "Google Maps",
            "routeMode": "El bilen tertiplemek",
            "voiceGuidance": True,
            "autoSmsOnDepart": False,
            "delayAlertToBoss": False,
            "liveGpsTracking": False,
        },
        "photos": {
            "imageQuality": "Ýokary (HD • 2-5 MB)",
            "autoWatermarkGps": False,
            "autoSendReportToBoss": False,
            "requireCustomerSignature": True,
            "offlineQueueUpload": False,
        },
        "notifications": {
            "soundOnNewOrder": True,
            "pushOnAddressChange": True,
            "telegramOnBonus": False,
            "vehicleMaintenanceAlert": True,
        },
    },
}
# Promises the backend cannot keep. They always read as off, whatever is saved.
NOT_IMPLEMENTED = {
    "twoFactorEnabled", "twoFactorWhatsapp", "autoTigerSync", "autoSyncWaybills", "syncEvery15Min",
    "whatsappZReportToBoss", "notifyTigerOnLowStock", "autoSmsOnDepart", "delayAlertToBoss",
    "liveGpsTracking", "autoSendReportToBoss", "telegramOnBonus", "autoPushTiger", "autoSendCashier",
    "autoApprovalOnLimitExceed", "alertBelow85Plan", "autoSyncPriceListToErp", "twoFactorWhatsApp",
    "erpSyncEvery15Min", "erpAutoUpdatePriceList", "autoGenerateContract", "autoNotifyBossOnLeave",
    "autoWhatsappLateAlert", "smsOnNewLeave", "emailOnNewResume",
}
NOTIFICATIONS = {
    Panel.SATYJY: {
        "newDirective": True, "checklistReminders": True, "bonusApproved": True, "lowStockAlert": True,
    },
    Panel.KASSIR: {
        "whatsappDirectives": False, "telegramUrgent": False, "soundOnNewOrder": True,
    },
    Panel.BUHGALTER: {
        "whatsappReports": False, "telegramTigerAlerts": False, "soundOnPayment": True,
    },
    Panel.ELTIP_BERIJI: {
        "whatsappCustomerUpdates": False, "telegramRouteAlerts": False, "soundOnNewOrder": True,
    },
}


def merge(known: dict, saved) -> dict:
    """`known` with saved values of the same type; unknown keys and wrong types are dropped."""
    saved = saved if isinstance(saved, dict) else {}
    result = {}
    for key, default in known.items():
        value = saved.get(key, default)
        if isinstance(default, dict):
            result[key] = merge(default, value)
        elif key in NOT_IMPLEMENTED:
            result[key] = False
        elif type(value) is type(default):
            result[key] = value[:255] if isinstance(value, str) else value
        else:
            result[key] = default
    return result


def load(staff: Staff, page: str, known: dict) -> dict:
    return merge(known, (staff.app_data or {}).get(page))


def store(staff: Staff, page: str, values: dict) -> None:
    staff.app_data = {**(staff.app_data or {}), page: values}
    staff.save(update_fields=["app_data"])


class ProfileInput(serializers.Serializer):
    fullName = serializers.CharField(max_length=300, required=False)
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True)
    email = serializers.EmailField(required=False, allow_blank=True)
    telegram = serializers.CharField(max_length=100, required=False, allow_blank=True)
    driverLicense = serializers.CharField(max_length=100, required=False, allow_blank=True)
    schedule = serializers.CharField(max_length=255, required=False, allow_blank=True)
    workSchedule = serializers.CharField(max_length=255, required=False, allow_blank=True)
    language = serializers.ChoiceField(choices=LANGUAGES, required=False)
    notifications = serializers.DictField(child=serializers.BooleanField(), required=False)

    def validate_phone(self, value):
        phone = validate_unique_phone(value, self.context["staff"])
        if self.context["staff"].phone_number and not phone:
            raise serializers.ValidationError("Telefon belgisi giriş üçin gerek.")
        return phone


class PersonalView(AppView):
    permission_classes = (PanelAccess,)
    write_access = ()  # one's own page never depends on the createEdit switch


@extend_schema(responses={200: OpenApiTypes.OBJECT})
class SettingsView(PersonalView):
    def payload(self) -> dict:
        return {
            **load(self.request.user, f"{self.panel}.settings", SETTINGS[self.panel]),
            **self.extra(),
        }

    def extra(self) -> dict:
        return {}

    def get(self, request):
        return Response(self.payload())

    def save(self):
        if not isinstance(self.request.data, dict):
            raise serializers.ValidationError("Expected an object.")
        known, page = SETTINGS[self.panel], f"{self.panel}.settings"
        current = load(self.request.user, page, known)
        incoming = {
            key: {**current[key], **value}
            if isinstance(current.get(key), dict) and isinstance(value, dict)
            else value
            for key, value in self.request.data.items()
        }
        store(self.request.user, page, merge(known, {**current, **incoming}))
        return Response(
            {"success": True, "settings": self.payload(), "message": "Sazlamalar ýatda saklandy"}
        )


@extend_schema(tags=["App: Cashier"])
class CashierSettingsView(SettingsView):
    panel = Panel.KASSIR

    def extra(self):
        return {"activeSessions": []}

    @extend_schema(request=OpenApiTypes.OBJECT)
    def patch(self, request):
        return self.save()


@extend_schema(tags=["App: Warehouse"])
class WarehouseSettingsView(SettingsView):
    panel = Panel.SKLADCY

    def extra(self):
        return {"lastLoginText": "", "apiServer": "Logo Tiger (diňe okamak)", "warehouseCode": ""}

    @extend_schema(request=OpenApiTypes.OBJECT)
    def patch(self, request):
        return self.save()


@extend_schema(tags=["App: Delivery"])
class DriverSettingsView(SettingsView):
    panel = Panel.ELTIP_BERIJI

    def extra(self):
        return {"security": {"twoFactorEnabled": False, "activeSession": "", "lastLogin": ""}}

    @extend_schema(request=OpenApiTypes.OBJECT)
    def put(self, request):
        return self.save()


@extend_schema(responses={200: OpenApiTypes.OBJECT})
class ProfileView(PersonalView):
    extras = {"telegram": "", "driverLicense": "", "language": LANGUAGES[0]}

    @property
    def page(self) -> str:
        return f"{self.panel}.profile"

    def common(self) -> dict:
        staff = self.request.user
        saved = (staff.app_data or {}).get(self.page) or {}
        return {
            "fullName": display_name(staff),
            "phone": format_phone(staff.phone_number),
            "email": staff.email,
            **merge(self.extras, saved),
            "notifications": merge(NOTIFICATIONS.get(self.panel, {}), saved.get("notifications")),
        }

    def get(self, request):
        return Response(self.payload())

    def save(self):
        staff = self.request.user
        data = self.read(ProfileInput, context={"staff": staff}, partial=True)
        if "fullName" in data:
            first, _, last = data["fullName"].strip().partition(" ")
            staff.first_name, staff.last_name = first[:150], last.strip()[:150]
        if "phone" in data:
            staff.phone_number = data["phone"]
        if "email" in data:
            staff.email = data["email"]
        saved = (staff.app_data or {}).get(self.page) or {}
        keep = {k: data[k] for k in (*self.extras, "notifications") if k in data}
        staff.app_data = {**(staff.app_data or {}), self.page: {**saved, **keep}}
        staff.save(
            update_fields=["first_name", "last_name", "phone_number", "email", "app_data"]
        )
        return Response(
            {"success": True, "profile": self.payload(), "message": "Profil täzelendi"}
        )


def employee_facts(staff: Staff, panel: str) -> dict:
    return {
        "employeeCode": f"#{staff.pk}",
        "roleBadge": PANEL_TITLES[panel],
        "position": PANEL_TITLES[panel],
        "schedule": "",
        "startDate": timezone.localtime(staff.date_joined).strftime("%d.%m.%Y"),
        "lastLogin": short_time(staff.last_seen),
    }


@extend_schema(tags=["App: Seller"])
class SellerProfileView(ProfileView):
    panel = Panel.SATYJY

    def payload(self) -> dict:
        staff = self.request.user
        facts = employee_facts(staff, self.panel)
        orders = Order.objects.filter(seller=staff)
        month = (
            orders.filter(created_at__gte=start_of_month())
            .exclude(status=OrderStatus.REJECTED)
            .aggregate(total=Sum("amount"))["total"]
        )
        activity = [
            {
                "id": str(order.pk),
                "timestamp": short_time(order.updated_at),
                "text": f"{order.code} {order.item_name}: {STAGE_LABELS[order.status]}",
            }
            for order in orders.order_by("-updated_at")[:30]
        ]
        return {
            **self.common(),
            "role": facts["roleBadge"],
            "roleSubtitle": facts["position"],
            "startedAt": facts["startDate"],
            "active": staff.is_active,
            "avatarUri": None,
            "twoFactorEnabled": False,
            "lastLogin": facts["lastLogin"],
            "activeDevices": "",
            "kpi": {"monthlySalesTmt": money(month), "monthlyBonusTmt": 0, "attendanceDays": 0},
            "recentActivity": activity[:5],
            "fullActivity": activity,
        }

    @extend_schema(request=ProfileInput)
    def patch(self, request):
        return self.save()


@extend_schema(tags=["App: Cashier"])
class CashierProfileView(ProfileView):
    panel = Panel.KASSIR

    def payload(self) -> dict:
        return {
            **self.common(),
            **employee_facts(self.request.user, self.panel),
            "monthlyKpiPct": 0,
            "monthlyBonusTmt": 0,
            "avatarUri": None,
        }

    @extend_schema(request=ProfileInput)
    def patch(self, request):
        return self.save()


@extend_schema(tags=["App: Accountant"])
class AccountantProfileView(ProfileView):
    panel = Panel.BUHGALTER

    def payload(self) -> dict:
        return {
            **self.common(),
            **employee_facts(self.request.user, self.panel),
            "monthlyAccuracyPct": 0,
            "monthlySalaryTmt": 0,
        }

    @extend_schema(request=ProfileInput)
    def patch(self, request):
        return self.save()


@extend_schema(tags=["App: Accountant"])
class AccountantSettingsView(SettingsView):
    """Tiger's address and login are never sent to the app."""

    panel = Panel.BUHGALTER

    def extra(self):
        staff, today = self.request.user, timezone.localdate()
        return {
            "kpi": {
                "fiscal_period": f"{today:%m.%Y}",
                "tiger_api_status": "Diňe okamak",
                "tiger_api_host": "",
                "security_label": "Parol",
                "security_sub": "",
                "lang_currency": "TMT",
            },
            "tiger": {
                "apiBaseUrl": "",
                "apiUser": "",
                "companyNo": "",
                "periodNo": "",
                "syncInterval": "Göni okalýar",
                "connectionOnline": True,
                "connectionLabel": "Diňe okamak",
            },
            "configuredAccounts": [],
            "security": {
                "fullName": display_name(staff),
                "position": PANEL_TITLES[self.panel],
                "twoFactorEnabled": False,
                "activeSessions": "",
            },
            "backup": {"lastBackupAt": ""},
        }

    @extend_schema(request=OpenApiTypes.OBJECT)
    def patch(self, request):
        return self.save()


@extend_schema(tags=["App: Commercial"])
class CommercialSettingsView(SettingsView):
    """The rules chosen here are notes: the discount limit is fixed and no bonus is calculated."""

    panel = Panel.KOMMERSIYA_DIR

    def payload(self):
        staff, limit = self.request.user, f"{DIRECTOR_LIMIT}%"
        plans = SalesTarget.objects.filter(month=this_month(), amount__gt=0)
        return {
            "kpi": {
                "pricePolicyValue": "Logo Tiger bahasy",
                "pricePolicySub": "Göni okalýar",
                "discountLimitValue": f"Maks. {limit}",
                "discountLimitSub": f"{limit}-den ýokary: diňe Başlyk",
                "sellersKpiValue": f"{plans.count()} meýilnama",
                "sellersKpiSub": month_label(this_month()),
                "logoTigerApiValue": "Diňe okamak",
                "logoTigerApiSub": "",
            },
            "account": {
                "fullName": display_name(staff),
                "roleTitle": PANEL_TITLES[self.panel],
                "lastLoginText": short_time(staff.last_seen),
            },
            "erpInfo": {"apiServer": "Logo Tiger (diňe okamak)", "cashWarehouse": ""},
            "settings": super().payload(),
        }

    @extend_schema(request=OpenApiTypes.OBJECT)
    def patch(self, request):
        return self.save()


@extend_schema(tags=["App: Commercial"])
class CommercialProfileView(ProfileView):
    panel = Panel.KOMMERSIYA_DIR

    def payload(self) -> dict:
        staff, common = self.request.user, self.common()
        facts = employee_facts(staff, self.panel)
        decisions = [
            (row.decided_at, f"{row.code} {row.item_name}: {row.get_status_display()}")
            for model in (DiscountRequest, PriceChange)
            for row in model.objects.filter(decided_by=staff).order_by("-decided_at")[:10]
        ]
        decisions.sort(reverse=True)
        return {
            "kpi": {
                "positionValue": facts["position"],
                "positionSub": "",
                "tenureValue": facts["startDate"],
                "tenureSub": "Ulgama goşulan senesi",
                "kpiValue": "",
                "kpiSub": "",
                "leaveValue": "",
                "leaveSub": "",
            },
            "identity": {
                "fullName": common["fullName"],
                "roleTitle": facts["position"],
                "statusText": "Aktiw" if staff.is_active else "",
                "employeeCode": facts["employeeCode"],
                "location": "",
            },
            "fields": [
                {"key": "fullName", "label": "Doly ady", "value": common["fullName"]},
                {"key": "position", "label": "Wezipesi", "value": facts["position"]},
                {"key": "phone", "label": "Telefon belgisi", "value": common["phone"],
                 "editable": True},
                {"key": "email", "label": "E-poçta salgysy", "value": common["email"],
                 "editable": True},
            ],
            "documents": [],
            "session": {
                "currentSession": facts["lastLogin"],
                "device": "",
                "ipAddress": "",
                "twoFactorStatus": "Öçürilen",
            },
            "activity": [
                {"id": str(i), "time": short_time(moment), "text": text}
                for i, (moment, text) in enumerate(decisions[:10])
            ],
        }

    @extend_schema(request=ProfileInput)
    def patch(self, request):
        return self.save()


@extend_schema(tags=["App: HR"])
class HrSettingsView(SettingsView):
    """The working rules are notes until attendance and leave are built."""

    panel = Panel.HR

    def extra(self):
        hours = load(self.request.user, f"{self.panel}.settings", SETTINGS[self.panel])
        return {
            "kpi": {
                "workHoursLabel": hours["workSchedule"]["dailyHours"],
                "workDaysSub": "",
                "contractTypesLabel": "Möhletsiz & Synag",
                "contractTypesSub": "",
                "notificationsLabel": "",
                "notificationsSub": "",
                "securityLabel": "Parol",
                "securitySub": "",
            },
            "security": {
                "twoFactorEnabled": False,
                "lastLogin": short_time(self.request.user.last_seen),
            },
        }

    @extend_schema(request=OpenApiTypes.OBJECT)
    def patch(self, request):
        return self.save()

    @extend_schema(request=OpenApiTypes.OBJECT)
    def put(self, request):
        return self.save()


@extend_schema(tags=["App: HR"])
class HrProfileView(ProfileView):
    panel = Panel.HR
    extras = {"schedule": ""}

    def payload(self) -> dict:
        staff, common = self.request.user, self.common()
        facts = employee_facts(staff, self.panel)
        file = getattr(staff, "hr_file", None) or EmployeeFile(staff=staff)
        started = file.hired_on.strftime("%d.%m.%Y") if file.hired_on else facts["startDate"]
        pay = has_access(staff, AccessKey.ACCOUNTING_PAYROLL) and file.base_salary
        hired = Candidate.objects.filter(created_by=staff).select_related("vacancy")[:10]
        return {
            **{key: common[key] for key in ("fullName", "phone", "email", "schedule")},
            "shortName": short_name(common["fullName"]),
            "employeeCode": facts["employeeCode"],
            "roleBadge": facts["roleBadge"],
            "statusBadge": file.state,
            "location": "",
            "position": file.position or facts["position"],
            "positionShort": file.position or facts["position"],
            "tenureLabel": "",
            "hiredDate": started,
            "monthlyKpiPct": 0,
            "remainingLeaveDays": 0,
            "birthDate": file.birth_date.strftime("%d.%m.%Y") if file.birth_date else "",
            "passport": file.passport,
            "contractNumber": file.contract_number,
            "salaryLabel": f"{money(pay)} TMT" if pay else "",
            "documents": [d.title for d in staff.hr_documents.all()],
            "session": {
                "currentSession": facts["lastLogin"],
                "device": "",
                "ipAddress": "",
                "twoFactorLabel": "Öçürilen",
            },
            "recentActivities": [
                {
                    "id": str(c.pk),
                    "text": f"{short_time(c.decided_at or c.created_at)} • {c.full_name} "
                    f"({c.vacancy.title}): {c.state}",
                }
                for c in hired
            ],
        }

    @extend_schema(request=ProfileInput)
    def patch(self, request):
        return self.save()

    @extend_schema(request=ProfileInput)
    def put(self, request):
        return self.save()


@extend_schema(tags=["App: Purchasing"])
class PurchasingProfileView(ProfileView):
    panel = Panel.UPJUNCILIK
    extras = {"workSchedule": ""}

    def profile(self) -> dict:
        staff, common = self.request.user, self.common()
        facts = employee_facts(staff, self.panel)
        month = PurchaseOrder.objects.filter(created_at__gte=start_of_month())
        paid = PurchasePayment.objects.filter(paid_at__gte=start_of_month())
        limit = f"{money(PurchaseSettings.current().max_order_limit)} TMT"
        return {
            **{key: common[key] for key in ("fullName", "email", "phone", "workSchedule")},
            "roleTitleReadOnly": facts["position"],
            "startDateReadOnly": facts["startDate"],
            "positionShort": facts["position"],
            "departmentLabel": "Üpjünçilik",
            "monthlyOrdersSummary": f"{month.count()} sargyt",
            "monthlySpendSummary": f"{money(sum(p.payable for p in paid))} TMT tölendi",
            "savingsHeadline": "",
            "savingsSub": "",
            "statusHeadline": "Aktiw" if staff.is_active else "",
            "lastLoginSub": facts["lastLogin"],
            "avatarRemoved": True,
            "documents": [],
            "rbacAllowed": [
                "Skladyň talaplaryny kabul etmek",
                "Satyn alyş sargytlaryny döretmek",
                "Üpjünçileriň bahalaryny deňeşdirmek",
                "Hasap-fakturalary ibermek",
                "Gelen ýükleri sklada tabşyrmak",
            ],
            "rbacRestricted": f"{limit}-dan ýokary sargydy tassyklamak (diňe Başlyk)",
            "rbacApprovedByNote": "",
            "sessions": [],
        }

    def payload(self) -> dict:
        return {"profile": self.profile()}

    @extend_schema(request=ProfileInput)
    def patch(self, request):
        response = self.save()
        response.data["profile"] = self.profile()
        return response


@extend_schema(tags=["App: Logistics"])
class LogisticsProfileView(ProfileView):
    panel = Panel.LOGISTIKACY
    extras = {"workSchedule": ""}

    def profile(self) -> dict:
        staff, common = self.request.user, self.common()
        facts = employee_facts(staff, self.panel)
        month = Shipment.objects.filter(finalized_at__gte=start_of_month())
        counted = list(month.prefetch_related("lines"))
        right = sum(not s.differences for s in counted)
        return {
            **{key: common[key] for key in ("fullName", "email", "phone", "workSchedule")},
            "roleTitleReadOnly": facts["position"],
            "startDateText": facts["startDate"],
            "kpi": {
                "roleTitle": facts["position"],
                "roleSub": "",
                "monthlyShipments": f"{len(counted)} partiýa / "
                f"{sum(s.actual_qty or 0 for s in counted)} toplum",
                "monthlyShipmentsSub": "Şu aý swerkasy tassyklanan",
                "reconciliationAccuracy": f"{round(100 * right / len(counted))}%" if counted else "",
                "reconciliationAccuracySub": f"{len(counted) - right} partiýada tapawut",
                "workStatus": "Aktiw" if staff.is_active else "",
                "workStatusSub": facts["lastLogin"],
            },
            "documents": [],
            "permissionsGranted": [
                "Daşary ýurt sargytlaryny yzarlamak",
                "Invoice we Packing List resmileşdirmek",
                "Swerkany we tapawut aktyny barlamak",
                "Öz bahasyny hasaplap Başlyga ibermek",
                "Gümrük we ulag çykdajylaryny hasaba almak",
            ],
            "permissionsRestricted": ["Satuw bahasyny kesgitlemek (diňe Başlyk)"],
            "sessions": [],
        }

    def payload(self) -> dict:
        return {"profile": self.profile()}

    @extend_schema(request=ProfileInput)
    def patch(self, request):
        response = self.save()
        response.data["profile"] = self.profile()
        return response


@extend_schema(tags=["App: Delivery"])
class DriverProfileView(ProfileView):
    panel = Panel.ELTIP_BERIJI

    def payload(self) -> dict:
        staff = self.request.user
        vehicle = getattr(staff, "vehicle", None)
        return {
            **self.common(),
            **employee_facts(staff, self.panel),
            "assignedVehicle": str(vehicle) if vehicle else "",
            "satisfactionPct": 0,
            "monthlyBonusTmt": 0,
            "monthlyInstallations": Order.objects.filter(
                driver=staff, installed_at__gte=start_of_month()
            ).count(),
        }

    @extend_schema(request=ProfileInput)
    def put(self, request):
        return self.save()


@extend_schema(tags=["App: Warehouse"])
class WarehouseProfileView(ProfileView):
    """Passport, contract and salary are not kept here, so they stay empty."""

    panel = Panel.SKLADCY

    def payload(self) -> dict:
        staff, common = self.request.user, self.common()
        facts = employee_facts(staff, self.panel)
        loaded = Order.objects.filter(loaded_by=staff).order_by("-loaded_at")
        empty = ("birthDate", "passport", "contract", "schedule", "salary", "warehouse")
        return {
            "fullName": common["fullName"],
            "roleBadge": facts["roleBadge"],
            "statusBadge": "Işjeň" if staff.is_active else "Ýapyk",
            "employeeId": facts["employeeCode"],
            "location": "",
            "kpi": {
                "positionTitle": facts["position"],
                "positionSub": "",
                "tenureText": facts["startDate"],
                "tenureSub": "Ulgama goşulan senesi",
                "monthlyKpi": str(loaded.filter(loaded_at__gte=start_of_month()).count()),
                "monthlyKpiSub": "Şu aý ýüklenen sargyt",
                "leaveDaysText": "",
                "leaveDaysSub": "",
            },
            "details": {
                "fullName": common["fullName"],
                "position": facts["position"],
                "phone": common["phone"],
                "email": common["email"],
                **dict.fromkeys(empty, ""),
            },
            "documents": [],
            "session": {
                "currentSession": facts["lastLogin"],
                "device": "",
                "ipAddress": "",
                "twoFactorStatus": "Öçürilen",
            },
            "recentActivities": [
                {"id": str(o.pk), "text": f"{short_time(o.loaded_at)} • {o.code} ýüklendi"}
                for o in loaded[:10]
            ],
        }

    @extend_schema(request=ProfileInput)
    def patch(self, request):
        return self.save()


# Bonus pages: honest zeros until Baslyk gives the rules
NO_RULES = "Bonus düzgünleri heniz girizilmedi"


@extend_schema(tags=["App: Seller"], responses={200: OpenApiTypes.OBJECT})
class SellerBonusesView(PersonalView):
    panel = Panel.SATYJY

    def get(self, request):
        money_keys = ("monthly_bonus_tmt", "today_bonus_tmt", "pending_bonus_tmt", "plan_pct",
                      "plan_current_tmt", "plan_target_tmt")
        counts = ("all", "today", "month", "confirmed", "pending")
        plan = {}
        if own_plan(request.user) and not request.user.is_baslyk:
            me = find_seller(str(request.user.pk))
            plan = {
                "plan_pct": me.percent,
                "plan_current_tmt": money(me.achieved),
                "plan_target_tmt": money(me.plan),
            }
        return Response(
            {
                "summary": {
                    **dict.fromkeys(money_keys, 0),
                    **plan,
                    "counts": dict.fromkeys(counts, 0),
                },
                "items": [],
                "rates": [],
                "pastMonths": [],
            }
        )


@extend_schema(tags=["App: Cashier"], responses={200: OpenApiTypes.OBJECT})
class CashierBonusesView(PersonalView):
    panel = Panel.KASSIR

    def get(self, request):
        numbers = ("monthly_total_tmt", "today_delta_tmt", "today_earned_tmt", "accuracy_pct",
                   "plan_current_tmt", "plan_target_tmt", "plan_pct")
        texts = ("today_delta_label", "today_subtitle", "accuracy_subtitle", "payout_date_label",
                 "payout_subtitle")
        return Response(
            {
                "summary": {
                    **dict.fromkeys(numbers, 0),
                    **dict.fromkeys(texts, ""),
                    "motivation_note": NO_RULES,
                    "counts": {"all": 0, "cashier_sync": 0, "boss_award": 0},
                },
                "items": [],
                "rules": [],
            }
        )


@extend_schema(tags=["App: Delivery"], responses={200: OpenApiTypes.OBJECT})
class DriverBonusesView(PersonalView):
    panel = Panel.ELTIP_BERIJI

    def get(self, request):
        numbers = ("monthTotalTmt", "todayEarnedTmt", "satisfactionPct")
        texts = ("monthSubHighlight", "monthSubRest", "todaySub", "satisfactionHighlight",
                 "satisfactionRest", "payoutDateLabel", "payoutSub")
        return Response(
            {
                "kpi": {**dict.fromkeys(numbers, 0), **dict.fromkeys(texts, "")},
                "goal": {"title": "", "currentTmt": 0, "targetTmt": 0, "progressPct": 0,
                         "motivationText": NO_RULES},
                "rules": [],
                "counts": {"all": 0, "installation": 0, "bossAward": 0},
                "history": [],
            }
        )
