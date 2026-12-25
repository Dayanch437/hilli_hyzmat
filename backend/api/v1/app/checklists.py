"""Daily duties. Everyone in a panel gets their own copy each day."""

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.response import Response

from hr.models import ChecklistEntry, ChecklistTemplate
from users.enums import Panel

from .auth import PANEL_TITLES, display_name
from .common import AppView, PanelAccess, short_time

DONE, WORKING, WAITING = "Tamamlandy", "Işlenilýär", "Garaşylýar"


def todays_entries(staff, panel: str) -> list[ChecklistEntry]:
    today = timezone.localdate()
    entries = ChecklistEntry.objects.filter(
        staff=staff, date=today, template__panel=panel
    ).select_related("template")
    templates = ChecklistTemplate.objects.filter(panel=panel, is_active=True)
    missing = templates.exclude(pk__in=entries.values("template"))
    ChecklistEntry.objects.bulk_create(
        [
            ChecklistEntry(
                template=template,
                staff=staff,
                date=today,
                steps=[
                    {"id": f"{template.pk}-{n}", "label": line.strip(), "completed": False}
                    for n, line in enumerate(filter(str.strip, template.steps.splitlines()), 1)
                ],
            )
            for template in missing
        ],
        ignore_conflicts=True,
    )
    return list(entries.all())


def entry_status(entry: ChecklistEntry) -> str:
    if entry.completed_at:
        return DONE
    return WORKING if any(step["completed"] for step in entry.steps) else WAITING


def deadline_label(entry: ChecklistEntry) -> str:
    deadline = entry.template.deadline
    return f"{deadline:%H:%M}-a çenli" if deadline else ""


def simple_payload(entry: ChecklistEntry) -> dict:
    """The app's `ChecklistItem`."""
    item = {
        "id": str(entry.pk),
        "title": entry.template.title,
        "completed": entry.completed_at is not None,
    }
    if entry.completed_at:
        item["completedAt"] = short_time(entry.completed_at)
    elif entry.template.deadline:
        item["note"] = f"Möhleti: {entry.template.deadline:%H:%M}"
    return item


def subtitle(entry: ChecklistEntry) -> str:
    if entry.completed_at:
        return f"{short_time(entry.completed_at)}-de tamamlandy"
    return f"{entry_status(entry)} • {deadline_label(entry)}".rstrip(" •")


def seller_payload(entry: ChecklistEntry) -> dict:
    template = entry.template
    payload = {
        "id": str(entry.pk),
        "title": template.title,
        "subtitle": subtitle(entry),
        "status": entry_status(entry),
        "deadlineLabel": deadline_label(entry),
        "category": template.category or "Düzgün boýunça",
        "department": template.department,
        "supervisor": "Başlyk",
        "subTasks": entry.steps,
        "note": entry.note,
    }
    if template.deadline:
        payload["deadline"] = f"{template.deadline:%H:%M}"
    if entry.photo_name:
        payload["photoProofName"] = entry.photo_name
    return payload


def cashier_payload(entry: ChecklistEntry) -> dict:
    template = entry.template
    return {
        "id": str(entry.pk),
        "title": template.title,
        "shortTitle": template.title,
        "subtitle": subtitle(entry),
        "phase": template.phase,
        "status": entry_status(entry),
        "deadlineLabel": deadline_label(entry),
        "roleLabel": f"{PANEL_TITLES[Panel.KASSIR]} ({display_name(entry.staff)})",
        "goal": template.goal or template.title,
        "subSteps": entry.steps,
        "note": entry.note,
        "photoName": entry.photo_name,
    }


class StepInput(serializers.Serializer):
    id = serializers.CharField(max_length=50)
    completed = serializers.BooleanField()


class SubtasksInput(serializers.Serializer):
    sub_tasks = StepInput(many=True)


class FinishInput(serializers.Serializer):
    note = serializers.CharField(max_length=4000, required=False, allow_blank=True)
    photo_name = serializers.CharField(max_length=255, required=False, allow_blank=True)
    sub_tasks = StepInput(many=True, required=False)
    sub_steps = StepInput(many=True, required=False)


class CompletedInput(serializers.Serializer):
    completed = serializers.BooleanField()


def tick(entry: ChecklistEntry, steps: list[dict]) -> None:
    """Take only the ticks from the app; the wording of a duty is Baslyk's."""
    ticks = {step["id"]: step["completed"] for step in steps}
    entry.steps = [{**s, "completed": ticks.get(s["id"], s["completed"])} for s in entry.steps]


def set_completed(entry: ChecklistEntry, completed: bool) -> None:
    entry.completed_at = timezone.now() if completed else None
    entry.steps = [{**step, "completed": completed} for step in entry.steps]


class ChecklistView(AppView):
    permission_classes = (PanelAccess,)
    write_access = ()

    def entry(self, pk: int) -> ChecklistEntry:
        """Today's own duty only: yesterday's list is closed."""
        return get_object_or_404(
            ChecklistEntry.objects.select_for_update(of=("self",)).select_related("template", "staff"),
            pk=pk,
            staff=self.request.user,
            date=timezone.localdate(),
            template__panel=self.panel,
        )

    def finish(self, pk: int) -> ChecklistEntry:
        data, entry = self.read(FinishInput), self.entry(pk)
        tick(entry, data.get("sub_tasks") or data.get("sub_steps") or [])
        entry.completed_at = entry.completed_at or timezone.now()
        entry.note = data.get("note", entry.note)
        entry.photo_name = data.get("photo_name") or entry.photo_name
        entry.save()
        return entry


@extend_schema(tags=["App: Checklists"], responses={200: OpenApiTypes.OBJECT})
class SellerChecklistView(ChecklistView):
    panel = Panel.SATYJY

    def get(self, request):
        entries = todays_entries(request.user, self.panel)
        states = [entry_status(entry) for entry in entries]
        active = next((e for e in entries if entry_status(e) == WORKING), None)
        done = states.count(DONE)
        return Response(
            {
                "summary": {
                    "total": len(entries),
                    "completed": done,
                    "in_progress": states.count(WORKING),
                    "pending": states.count(WAITING),
                    "completion_pct": round(100 * done / len(entries)) if entries else 0,
                    "active_task_label": active.template.title if active else "",
                },
                "items": [seller_payload(entry) for entry in entries],
            }
        )


@extend_schema(tags=["App: Checklists"], responses={200: OpenApiTypes.OBJECT})
class SellerSubtasksView(ChecklistView):
    panel = Panel.SATYJY

    @extend_schema(request=SubtasksInput)
    @transaction.atomic
    def patch(self, request, pk: int):
        data, entry = self.read(SubtasksInput), self.entry(pk)
        tick(entry, data["sub_tasks"])
        entry.save()
        return Response({"success": True, "task": seller_payload(entry)})


@extend_schema(tags=["App: Checklists"], responses={201: OpenApiTypes.OBJECT})
class SellerCompleteView(ChecklistView):
    panel = Panel.SATYJY

    @extend_schema(request=FinishInput)
    @transaction.atomic
    def post(self, request, pk: int):
        task = seller_payload(self.finish(pk))
        return Response({"success": True, "task": task}, status=status.HTTP_201_CREATED)


@extend_schema(tags=["App: Checklists"], responses={200: OpenApiTypes.OBJECT})
class SellerTasksView(ChecklistView):
    """The same duties in the short form used on the seller's home page."""

    panel = Panel.SATYJY

    def get(self, request):
        return Response([simple_payload(e) for e in todays_entries(request.user, self.panel)])


@extend_schema(tags=["App: Checklists"], responses={200: OpenApiTypes.OBJECT})
class SellerTaskView(ChecklistView):
    panel = Panel.SATYJY

    @extend_schema(request=CompletedInput)
    @transaction.atomic
    def patch(self, request, pk: int):
        data, entry = self.read(CompletedInput), self.entry(pk)
        set_completed(entry, data["completed"])
        entry.save()
        return Response({"success": True, "task": simple_payload(entry)})


@extend_schema(tags=["App: Checklists"], responses={200: OpenApiTypes.OBJECT})
class CashierChecklistView(ChecklistView):
    panel = Panel.KASSIR

    def get(self, request):
        entries = todays_entries(request.user, self.panel)
        done = sum(entry.completed_at is not None for entry in entries)

        def phase(name: str) -> tuple[str, str]:
            part = [e for e in entries if e.template.phase == name]
            finished = sum(e.completed_at is not None for e in part)
            state = DONE if part and finished == len(part) else WAITING
            return state, f"{finished} / {len(part)} ýerine ýetirildi"

        opening, midday, closing = phase("morning"), phase("midday"), phase("closing")
        phases = [entry.template.phase for entry in entries]
        return Response(
            {
                "summary": {
                    "completed": done,
                    "total": len(entries),
                    "completion_pct": round(100 * done / len(entries)) if entries else 0,
                    "pending": len(entries) - done,
                    "opening_status": opening[0],
                    "opening_subtitle": opening[1],
                    "sync_status": midday[0],
                    "sync_subtitle": midday[1],
                    "closing_status": closing[0],
                    "closing_subtitle": closing[1],
                    "counts": {
                        "all": len(entries),
                        **{name: phases.count(name) for name in ("morning", "midday", "closing")},
                    },
                },
                "items": [cashier_payload(entry) for entry in entries],
            }
        )


@extend_schema(tags=["App: Checklists"], responses={201: OpenApiTypes.OBJECT})
class CashierCompleteView(ChecklistView):
    panel = Panel.KASSIR

    @extend_schema(request=FinishInput)
    @transaction.atomic
    def post(self, request, pk: int):
        task = cashier_payload(self.finish(pk))
        return Response({"success": True, "task": task}, status=status.HTTP_201_CREATED)


@extend_schema(tags=["App: Checklists"], responses={200: OpenApiTypes.OBJECT})
class DriverChecklistItemView(ChecklistView):
    """Every call flips the tick; the app sends no body."""

    panel = Panel.ELTIP_BERIJI

    @extend_schema(request=None)
    @transaction.atomic
    def patch(self, request, pk: int):
        entry = self.entry(pk)
        set_completed(entry, entry.completed_at is None)
        entry.save()
        return Response({"success": True, "item": simple_payload(entry)})
