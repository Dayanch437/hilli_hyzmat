"""Baslyk's own settings and profile, the Tiger check and the backup button."""

import logging
import shlex
import subprocess
from datetime import datetime, timedelta
from pathlib import Path

from django.conf import settings
from django.db import transaction
from django.db.models import Sum
from django.http import Http404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.exceptions import APIException
from rest_framework.response import Response

from api.v1.common.permissions import IsBaslyk
from crm.models import BonusApproval, BonusAward, CompanySettings, DiscountRequest, PriceChange
from hr.models import Task
from purchasing.models import PurchaseOrder
from tiger.client import TigerConnectionError
from users.enums import Panel
from users.phones import format_phone

from .auth import PANEL_TITLES, display_name

from .checks import tiger_latency_ms
from .commercial import app_sales, tiger_status
from .common import AppView, NotAvailable, money, short_time, tmt
from .notifications import BOSS_PAGE, BOSS_SWITCHES, boss_switches
from .profiles import ProfileInput
from .sellers import month_label, this_month

logger = logging.getLogger(__name__)
TIGER, WHATSAPP = "logo-tiger", "whatsapp-telegram"
BACKUP_FRESH = timedelta(hours=26)  # the server makes one every night
BACKUP_PAUSE = timedelta(minutes=5)
LANGUAGES = ("Türkmençe (TM)", "Русский (RU)")


class BossPage(AppView):
    permission_classes = (IsBaslyk,)


# ---------------------------------------------------------------- Tiger and backup


def newest_backup():
    """Moment of the latest finished dump, or None."""
    if not settings.BACKUP_FOLDER:
        return None
    try:
        times = [f.stat().st_mtime for f in Path(settings.BACKUP_FOLDER).glob("*.dump")]
    except OSError:
        return None
    return datetime.fromtimestamp(max(times), timezone.get_current_timezone()) if times else None


@extend_schema(tags=["App: Başlyk"], responses={200: OpenApiTypes.OBJECT})
class TigerSyncView(BossPage):
    """Asks Tiger and says what the operator still has to enter. Tiger itself is only read."""

    @extend_schema(request=None)
    def post(self, request):
        latency = tiger_latency_ms()
        state = tiger_status(app_sales(this_month()))
        return Response(
            {"success": True, "message": f"Logo Tiger jogap berýär ({latency} ms). {state}."}
        )


@extend_schema(tags=["App: Başlyk"], responses={200: OpenApiTypes.OBJECT})
class IntegrationTestView(BossPage):
    @extend_schema(request=None)
    def post(self, request, pk: str):
        if pk == TIGER:
            latency = tiger_latency_ms()
            return Response(
                {"success": True, "message": f"Logo Tiger jogap berýär ({latency} ms)."}
            )
        if pk == WHATSAPP:
            raise NotAvailable("WhatsApp we Telegram heniz birikdirilmedi.")
        raise Http404


class BackupFailed(APIException):
    status_code = 503
    default_detail = "Arhiw ýasalmady. Serweriň žurnalyny barlaň."


@extend_schema(tags=["App: Başlyk"], responses={200: OpenApiTypes.OBJECT})
class BackupView(BossPage):
    """Runs the server's own backup command and waits for it. The dump stays on the server."""

    @extend_schema(request=None)
    def post(self, request):
        if not settings.BACKUP_COMMAND:
            raise NotAvailable("Bu serwerde arhiw düzülmedi.")
        last = newest_backup()
        if last and timezone.now() - last < BACKUP_PAUSE:
            message = f"Arhiw eýýäm bar: {short_time(last)}"
            return Response({"success": True, "message": message})
        try:
            subprocess.run(
                shlex.split(settings.BACKUP_COMMAND), check=True, timeout=50,
                capture_output=True, text=True,
            )
        except (OSError, subprocess.SubprocessError) as error:
            logger.error("Backup failed: %s %s", error, getattr(error, "stderr", ""))
            raise BackupFailed from None
        return Response(
            {"success": True, "message": f"Arhiw taýýar: {short_time(timezone.now())}"}
        )


# ---------------------------------------------------------------- settings


class CompanyInput(serializers.Serializer):
    """The page sends its switches too; none of them does anything yet, so they are ignored."""

    storeName = serializers.CharField(max_length=255, required=False, allow_blank=True)
    addressPhone = serializers.CharField(max_length=255, required=False, allow_blank=True)
    workHours = serializers.CharField(max_length=100, required=False, allow_blank=True)
    graceLimit = serializers.CharField(max_length=100, required=False, allow_blank=True)
    aiLang = serializers.CharField(max_length=100, required=False, allow_blank=True)


def company_payload() -> dict:
    row, last = CompanySettings.objects.filter(pk=1).first(), newest_backup()
    saved = row.values if row else {}
    try:
        tiger = (f"Jogap berýär ({tiger_latency_ms()} ms), diňe okamak", "success")
    except TigerConnectionError:
        tiger = ("Jogap bermeýär", "danger")
    return {
        "settings": {
            **{key: saved.get(key, "") for key in CompanyInput().fields},
            "qrAttendance": False,
            "gpsTracking": False,
            "lateWhatsapp": False,
            "autoBackup": last is not None and timezone.now() - last < BACKUP_FRESH,
        },
        "integrations": [
            {"id": TIGER, "title": "Logo Tiger", "statusLabel": tiger[0], "variant": tiger[1]},
            {
                "id": WHATSAPP, "title": "WhatsApp we Telegram habarnamalary",
                "statusLabel": "Birikdirilmedik", "variant": "warning",
            },
        ],
        "lastBackupLabel": short_time(last),
    }


@extend_schema(tags=["App: Başlyk"], responses={200: OpenApiTypes.OBJECT})
class SettingsView(BossPage):
    """One set for the company. `autoBackup` tells whether a fresh dump really exists."""

    def get(self, request):
        return Response(company_payload())

    @extend_schema(request=CompanyInput)
    @transaction.atomic
    def patch(self, request):
        data = self.read(CompanyInput)
        CompanySettings.objects.get_or_create(pk=1)
        row = CompanySettings.objects.select_for_update().get(pk=1)
        row.values, row.updated_by = {**row.values, **data}, request.user
        row.save()
        return Response(company_payload())


# ---------------------------------------------------------------- profile


class BossProfileInput(ProfileInput):
    language = serializers.ChoiceField(choices=LANGUAGES, required=False)
    notifOrders = serializers.BooleanField(required=False)
    notifCashier = serializers.BooleanField(required=False)


def recent_actions(staff) -> list[dict]:
    """What this person decided lately, newest first."""
    rows = [
        (t.created_at, f"{t.audience}: görkezme iberildi")
        for t in Task.objects.filter(created_by=staff, is_directive=True).order_by("-created_at")[:10]
    ]
    rows += [
        (o.approved_at, f"#{o.code} satyn alyş tassyklandy: {tmt(o.total)}")
        for o in PurchaseOrder.objects.filter(approved_by=staff).order_by("-approved_at")[:10]
    ]
    for model in (DiscountRequest, PriceChange):
        decided = model.objects.filter(decided_by=staff).order_by("-decided_at")[:10]
        rows += [
            (r.decided_at, f"{r.code} {r.item_name}: {r.get_status_display()}") for r in decided
        ]
    rows += [
        (a.approved_at, f"Bonus tassyklandy ({month_label(a.month)}): {tmt(a.amount)}")
        for a in BonusApproval.objects.filter(approved_by=staff).order_by("-approved_at")[:10]
    ]
    rows += [
        (a.created_at, f"Bonus berildi: {tmt(a.amount)}. {a.reason}")
        for a in BonusAward.objects.filter(given_by=staff)[:10]
    ]
    newest = sorted((r for r in rows if r[0]), key=lambda r: r[0], reverse=True)
    return [{"time": short_time(when), "text": text} for when, text in newest[:10]]


def profile_payload(staff) -> dict:
    saved, month = (staff.app_data or {}).get(BOSS_PAGE) or {}, this_month()
    paid = sum(
        rows.aggregate(total=Sum("amount"))["total"] or 0
        for rows in (BonusApproval.objects.filter(month=month), BonusAward.objects.filter(month=month))
    )
    return {
        "profile": {
            "fullName": display_name(staff),
            "roleTitle": PANEL_TITLES[Panel.BOSS],
            "phone": format_phone(staff.phone_number),
            "email": staff.email,
            "language": saved.get("language", LANGUAGES[0]),
            **boss_switches(staff),
            # Nothing stands behind these yet
            "twoFactorEnabled": False,
            "notifLate": False,
            "notifDigest": False,
        },
        "createdLabel": timezone.localtime(staff.date_joined).strftime("%d.%m.%Y"),
        "lastLoginLabel": short_time(staff.last_seen),
        "devicesLabel": "",
        "stats": {
            "directivesThisMonth": Task.objects.filter(
                created_by=staff, is_directive=True, created_at__date__gte=month
            ).count(),
            "approvedBonusesTmt": money(paid),
        },
        "activity": recent_actions(staff),
    }


@extend_schema(tags=["App: Başlyk"], responses={200: OpenApiTypes.OBJECT})
class ProfileView(BossPage):
    def get(self, request):
        return Response(profile_payload(request.user))

    @extend_schema(request=BossProfileInput)
    def patch(self, request):
        staff = request.user
        data = self.read(BossProfileInput, context={"staff": staff}, partial=True)
        if "fullName" in data:
            first, _, last = data["fullName"].strip().partition(" ")
            staff.first_name, staff.last_name = first[:150], last.strip()[:150]
        if "phone" in data:
            staff.phone_number = data["phone"]
        if "email" in data:
            staff.email = data["email"]
        page = (staff.app_data or {}).get(BOSS_PAGE) or {}
        keep = {k: data[k] for k in ("language", *BOSS_SWITCHES) if k in data}
        staff.app_data = {**(staff.app_data or {}), BOSS_PAGE: {**page, **keep}}
        staff.save(
            update_fields=["first_name", "last_name", "phone_number", "email", "app_data"]
        )
        return Response(profile_payload(staff))
