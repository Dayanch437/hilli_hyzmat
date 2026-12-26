"""The bell in the app. Everyone sees only their own notifications."""

from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework.response import Response

from chat.live import connected_ids, push
from chat.models import Message, Notification
from users.models import Staff

from .auth import display_name
from .common import AppView, short_time

Kind = Notification.Kind
LISTED = 50
BOSS_PAGE = "BOSS.profile"
BOSS_SWITCHES = {"notifOrders": False, "notifCashier": True}


def people_with(panel: str, author: Staff | None = None) -> list[Staff]:
    """Active people who work in a panel. Baslyk may open every panel but works in none."""
    people = Staff.objects.filter(is_active=True).prefetch_related("roles")
    if author is not None:
        people = people.exclude(pk=author.pk)
    return [p for p in people if not p.is_baslyk and panel in p.get_panels()]


def bosses(author: Staff | None = None) -> list[Staff]:
    people = Staff.objects.filter(is_active=True).prefetch_related("roles")
    return [p for p in people if p.is_baslyk and (author is None or p.pk != author.pk)]


def bosses_who_want(switch: str, author: Staff | None = None) -> list[Staff]:
    """Baslyk chooses on the profile page what to be told about."""
    return [p for p in bosses(author) if boss_switches(p)[switch]]


def boss_switches(staff: Staff) -> dict[str, bool]:
    saved = (staff.app_data or {}).get(BOSS_PAGE) or {}
    return {key: saved.get(key, default) is True for key, default in BOSS_SWITCHES.items()}


def notify(people, kind: str, title: str, body: str = "", target="") -> None:
    now = timezone.now()
    rows = Notification.objects.bulk_create(
        Notification(
            staff=person, kind=kind, title=title[:255], body=body[:500],
            target=str(target)[:64], created_at=now,
        )
        for person in people
    )
    ring(rows)


def ring(rows: list[Notification]) -> None:
    """A live copy for those who are connected; the app need not wait for its next question."""
    online = connected_ids() if rows else set()
    push(
        {
            row.staff_id: [{"type": "notification", "notification": payload(row)}]
            for row in rows
            if row.staff_id in online
        }
    )


def notify_message(message: Message) -> None:
    """
    Direct messages only: group channels have their own unread number. Unread messages of
    one chat stay one line, which moves to the top.
    """
    if message.chat.is_group:
        return
    sender, now = message.sender, timezone.now()
    fresh = {
        "title": display_name(sender)[:255],
        "body": (message.text or message.attachment_label)[:500],
        "created_at": now,
    }
    for person in message.chat.participants.filter(is_active=True).exclude(pk=sender.pk):
        waiting = Notification.objects.filter(staff=person, chat=message.chat, read_at=None)
        if waiting.update(**fresh):
            row = waiting.first()
        else:
            row = Notification.objects.create(
                staff=person, kind=Kind.CHAT, chat=message.chat, target=f"dm-{sender.pk}", **fresh
            )
        ring([row])


def mark_read(staff: Staff, **which) -> int:
    return Notification.objects.filter(staff=staff, read_at=None, **which).update(
        read_at=timezone.now()
    )


def payload(row: Notification) -> dict:
    return {
        "id": str(row.pk),
        "title": row.title,
        "body": row.body,
        "time": short_time(row.created_at),
        "unread": row.read_at is None,
        "kind": row.kind,
        "target": row.target,
        "createdAt": row.created_at.isoformat(),
    }


@extend_schema(tags=["App: Notifications"], responses={200: OpenApiTypes.OBJECT})
class NotificationListView(AppView):
    """The latest 50. `unreadCount` counts all unread ones."""

    def get(self, request):
        mine = Notification.objects.filter(staff=request.user)
        return Response(
            {
                "unreadCount": mine.filter(read_at=None).count(),
                "items": [payload(row) for row in mine[:LISTED]],
            }
        )


@extend_schema(tags=["App: Notifications"], responses={200: OpenApiTypes.OBJECT})
class ReadAllView(AppView):
    @extend_schema(request=None)
    def post(self, request):
        return Response({"success": True, "read": mark_read(request.user), "unreadCount": 0})


@extend_schema(tags=["App: Notifications"], responses={200: OpenApiTypes.OBJECT})
class ReadOneView(AppView):
    @extend_schema(request=None)
    def post(self, request, pk: int):
        get_object_or_404(Notification, pk=pk, staff=request.user)
        mark_read(request.user, pk=pk)
        left = Notification.objects.filter(staff=request.user, read_at=None).count()
        return Response({"success": True, "unreadCount": left})
