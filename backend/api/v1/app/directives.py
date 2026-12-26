"""Directives (görkezmeler): Baslyk sends them, recipients answer them."""

import re
from datetime import datetime, time, timedelta

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.response import Response

from api.v1.common.permissions import IsBaslyk
from hr.enums import Status
from hr.models import Task, TaskProgress
from users.enums import Panel
from users.models import Staff

from .auth import PANEL_TITLES, display_name
from .common import AppView, short_time
from .notifications import Kind, mark_read, notify

# Recipient ids used by the app -> (panel, name shown in lists)
DEPARTMENTS = {
    "dept-satyjy": (Panel.SATYJY, "Satyjylar"),
    "dept-kassir": (Panel.KASSIR, "Kassir"),
    "dept-delivery": (Panel.ELTIP_BERIJI, "Eltip beriji"),
    "dept-warehouse": (Panel.SKLADCY, "Sklad"),
    "dept-accountant": (Panel.BUHGALTER, "Buhgalter"),
    "dept-commercial": (Panel.KOMMERSIYA_DIR, "Kommersiýa bölümi"),
    "dept-logistics": (Panel.LOGISTIKACY, "Logistika"),
    "dept-hr": (Panel.HR, "Otdel Kadr"),
    "dept-procurement": (Panel.UPJUNCILIK, "Üpjünçilik"),
    "dept-tiger": (Panel.TIGER_OPERATOR, "Logo Tiger operatory"),
}
EVERYONE = ("Ähli işgärler", "Ähli bölümler")

WAITING, WORKING, DONE, LATE, SEEN = (
    "Garaşýar", "Ýerine ýetirilýär", "Tamamlandy", "Gijikdi", "Gördüm",
)
RECIPIENT_STATUS = {
    Status.PENDING: "Garaşylýar",
    Status.IN_PROGRESS: WORKING,
    Status.COMPLETED: DONE,
}


def panel_title(staff: Staff) -> str:
    panels = staff.get_panels()
    return PANEL_TITLES[panels[0]] if panels else ""


def find_recipients(target: str, author: Staff) -> tuple[list[Staff], str, str]:
    """Return (people, shown name, shown role) or raise a readable validation error."""
    people = [
        person
        for person in Staff.objects.filter(is_active=True).prefetch_related("roles")
        if person.pk != author.pk and not person.is_baslyk and not person.is_locked_out
    ]
    if target == "all":
        found, name, role = people, *EVERYONE
    elif target in DEPARTMENTS:
        panel, name = DEPARTMENTS[target]
        found, role = [p for p in people if panel in p.get_panels()], PANEL_TITLES[panel]
    else:
        found = [p for p in people if str(p.pk) == target]
        if not found:
            raise serializers.ValidationError({"employee_id": "Beýle işgär tapylmady."})
        name, role = display_name(found[0]), panel_title(found[0])
    if not found:
        raise serializers.ValidationError({"employee_id": "Bu bölümde işjeň işgär ýok."})
    return found, name, role


class DirectiveInput(serializers.Serializer):
    employee_id = serializers.CharField(default="all")
    text = serializers.CharField(max_length=4000)
    priority = serializers.ChoiceField(choices=("normal", "urgent"), default="normal")
    deadline = serializers.CharField(required=False, allow_blank=True)
    whatsapp_sync = serializers.BooleanField(default=False)

    def validate_deadline(self, value):
        """The app sends only a time, e.g. 16:00: the next moment the clock shows it."""
        value = value.strip()
        if not value:
            return None
        if match := re.fullmatch(r"([01]?\d|2[0-3]):([0-5]\d)", value):
            clock = time(int(match[1]), int(match[2]))
            moment = timezone.make_aware(datetime.combine(timezone.localdate(), clock))
            return moment if moment > timezone.now() else moment + timedelta(days=1)
        try:
            moment = parse_datetime(value)
        except ValueError:
            moment = None
        if moment is None:
            raise serializers.ValidationError("Möhleti 16:00 görnüşinde ýazyň.")
        return moment if timezone.is_aware(moment) else timezone.make_aware(moment)


class StatusInput(serializers.Serializer):
    status = serializers.ChoiceField(choices=(WORKING, DONE))


class SubStepInput(serializers.Serializer):
    id = serializers.CharField(max_length=100)
    label = serializers.CharField(max_length=500)
    completed = serializers.BooleanField()


class ReportInput(serializers.Serializer):
    note = serializers.CharField(max_length=4000, allow_blank=True, default="")
    sub_steps = SubStepInput(many=True, required=False, max_length=50)
    photo_name = serializers.CharField(max_length=255, required=False, allow_blank=True)
    send_whatsapp = serializers.BooleanField(default=False)


def boss_status(task: Task, progress: list[TaskProgress]) -> str:
    if task.status == Status.COMPLETED:
        return DONE
    if task.is_overdue:
        return LATE
    if any(p.status != Status.PENDING for p in progress):
        return WORKING
    if progress and all(p.seen_at for p in progress):
        return SEEN
    return WAITING


def boss_payload(task: Task) -> dict:
    progress = list(task.progress.all())
    role = task.audience_role
    if len(progress) > 1:
        done = sum(p.status == Status.COMPLETED for p in progress)
        role = f"{role} • {done}/{len(progress)}"
    return {
        "id": str(task.pk),
        "assignee": task.audience,
        "assigneeRole": role,
        "text": task.description,
        "deadline": short_time(task.deadline),
        "createdAt": short_time(task.created_at),
        "author": author_label(task),
        "urgent": task.is_urgent,
        "status": boss_status(task, progress),
        # Nothing is sent through WhatsApp yet, whatever the app asked for
        "sentViaWhatsApp": False,
        "recipients": [
            {
                "id": str(p.staff_id),
                "name": display_name(p.staff),
                "status": RECIPIENT_STATUS.get(p.status, WAITING),
                "seen": p.seen_at is not None,
                "reportNote": p.report_note,
            }
            for p in progress
        ],
    }


def author_label(task: Task) -> str:
    if task.created_by is None:
        return "Başlyk"
    title = "Başlyk" if task.created_by.is_baslyk else panel_title(task.created_by)
    return f"{display_name(task.created_by)} ({title})" if title else display_name(task.created_by)


def recipient_payload(progress: TaskProgress) -> dict:
    task = progress.task
    payload = {
        "id": str(task.pk),
        "author": author_label(task),
        "authorFullName": author_label(task),
        "authorEmail": task.created_by.email if task.created_by else "",
        "createdAt": short_time(task.created_at),
        "isToday": timezone.localtime(task.created_at).date() == timezone.localdate(),
        "urgent": task.is_urgent,
        "deadline": short_time(task.deadline),
        "status": RECIPIENT_STATUS.get(progress.status, RECIPIENT_STATUS[Status.PENDING]),
        "text": task.description,
        "sentViaWhatsApp": False,
        "subSteps": progress.sub_steps,
    }
    if task.is_overdue and progress.status != Status.COMPLETED:
        payload["deadlineNote"] = LATE
    if progress.report_note:
        payload["reportNote"] = progress.report_note
    if progress.photo_name:
        payload["photoProofName"] = progress.photo_name
    return payload


def create_directive(
    author: Staff, people: list[Staff], name: str, role: str, text: str, urgent=False, deadline=None
) -> Task:
    """Call inside a transaction: the task and its recipients belong together."""
    task = Task.objects.create(
        title=text[:255],
        description=text,
        deadline=deadline,
        is_urgent=urgent,
        is_directive=True,
        audience=name,
        audience_role=role,
        created_by=author,
        updated_by=author,
    )
    task.assigned_to.set(people)
    steps = [
        {"id": "do", "label": "Tabşyrygy ýerine ýetirmek", "completed": False},
        {"id": "report", "label": "Hasabat tabşyrmak", "completed": False},
    ]
    TaskProgress.objects.bulk_create(
        TaskProgress(task=task, staff=person, sub_steps=steps) for person in people
    )
    notify(people, Kind.TASK, f"Täze görkezme: {display_name(author)}", text, task.pk)
    return task


@extend_schema(tags=["App: Tasks"], responses={200: OpenApiTypes.OBJECT})
class BossDirectivesView(AppView):
    permission_classes = (IsBaslyk,)

    def get(self, request):
        tasks = (
            Task.objects.filter(is_directive=True)
            .exclude(status=Status.CANCELLED)
            .select_related("created_by")
            .prefetch_related("created_by__roles", "progress__staff")[:200]
        )
        return Response([boss_payload(task) for task in tasks])

    @extend_schema(request=DirectiveInput, responses={201: OpenApiTypes.OBJECT})
    @transaction.atomic
    def post(self, request):
        data = self.read(DirectiveInput)
        people, name, role = find_recipients(data["employee_id"], request.user)
        urgent = data["priority"] == "urgent"
        task = create_directive(
            request.user, people, name, role, data["text"], urgent, data.get("deadline")
        )
        return Response(
            {
                "success": True,
                "directive": {
                    "id": str(task.pk),
                    "status": task.status,
                    "employee_id": data["employee_id"],
                    "text": task.description,
                    "priority": data["priority"],
                    "deadline": short_time(task.deadline),
                    "whatsapp_sync": False,
                    "created_at": task.created_at.isoformat(),
                },
            },
            status=status.HTTP_201_CREATED,
        )


class BossStatusInput(serializers.Serializer):
    status = serializers.ChoiceField(choices=(DONE,))


@extend_schema(tags=["App: Tasks"], responses={200: OpenApiTypes.OBJECT})
class BossDirectiveStatusView(AppView):
    """Baslyk closes a task for everyone; what each person did stays as it was."""

    permission_classes = (IsBaslyk,)

    @extend_schema(request=BossStatusInput)
    @transaction.atomic
    def patch(self, request, pk: int):
        self.read(BossStatusInput)
        tasks = Task.objects.filter(is_directive=True).exclude(status=Status.CANCELLED)
        task = get_object_or_404(tasks.select_for_update(), pk=pk)
        if task.status != Status.COMPLETED:
            task.finish()
        return Response({"success": True, "message": "Görkezme tamamlandy"})


def my_progress(staff: Staff):
    return (
        TaskProgress.objects.filter(
            staff=staff, task__is_directive=True, task__is_deleted=False
        )
        .exclude(task__status=Status.CANCELLED)
        .select_related("task__created_by")
        .prefetch_related("task__created_by__roles")
        .order_by("-task__created_at")
    )


@extend_schema(tags=["App: Tasks"], responses={200: OpenApiTypes.OBJECT})
class MyDirectivesView(AppView):
    """The signed-in person's own directives. Loading the list marks them as seen."""

    def get(self, request):
        mine = list(my_progress(request.user)[:200])
        TaskProgress.objects.filter(pk__in=[p.pk for p in mine], seen_at=None).update(
            seen_at=timezone.now()
        )
        mark_read(request.user, kind=Kind.TASK)
        return Response(
            {
                "summary": {
                    "total": len(mine),
                    "urgent": sum(p.task.is_urgent and p.status != Status.COMPLETED for p in mine),
                    "in_progress": sum(p.status == Status.IN_PROGRESS for p in mine),
                    "completed": sum(p.status == Status.COMPLETED for p in mine),
                },
                "items": [recipient_payload(p) for p in mine],
            }
        )


@extend_schema(tags=["App: Tasks"], responses={200: OpenApiTypes.OBJECT})
class DirectiveStatusView(AppView):
    @extend_schema(request=StatusInput)
    @transaction.atomic
    def patch(self, request, pk: int):
        wanted = self.read(StatusInput)["status"]
        progress = get_object_or_404(my_progress(request.user), task_id=pk)
        if wanted == DONE:
            progress.complete()
        elif progress.status == Status.COMPLETED:
            raise serializers.ValidationError({"status": "Bu görkezme eýýäm tamamlandy."})
        else:
            progress.start()
        return Response({"success": True, "directive": recipient_payload(progress)})


@extend_schema(tags=["App: Tasks"])
class DirectiveReportView(AppView):
    """Saves the report and completes the directive. The photo itself is not uploaded here."""

    @extend_schema(request=ReportInput, responses={201: OpenApiTypes.OBJECT})
    @transaction.atomic
    def post(self, request, pk: int):
        data = self.read(ReportInput)
        progress = get_object_or_404(my_progress(request.user), task_id=pk)
        progress.report_note = data["note"]
        progress.photo_name = data.get("photo_name") or progress.photo_name
        if "sub_steps" in data:
            progress.sub_steps = [dict(step) for step in data["sub_steps"]]
        progress.complete()
        return Response(
            {"success": True, "directive": recipient_payload(progress)},
            status=status.HTTP_201_CREATED,
        )
