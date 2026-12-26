"""
Live events over WebSocket. The API saves things as before and then tells the people who
are connected right now; if the live service or Redis is down, only the speed is lost.
"""

import logging
from datetime import timedelta

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.db import transaction
from django.utils import timezone

from users.models import Staff

from .models import LiveConnection

logger = logging.getLogger(__name__)
HEARTBEAT = 30  # seconds
STALE = timedelta(seconds=HEARTBEAT * 3)
EVERYONE = "live-everyone"


def group_of(staff_id: int) -> str:
    return f"live-staff-{staff_id}"


def connected_ids() -> set[int]:
    fresh = LiveConnection.objects.filter(seen_at__gt=timezone.now() - STALE)
    return set(fresh.values_list("staff_id", flat=True))


def _send(events: list[tuple[str, dict]]) -> None:
    layer = get_channel_layer()
    if layer is None:
        return

    async def send_all():
        for group, event in events:
            await layer.group_send(group, {"type": "live.event", "event": event})

    try:
        async_to_sync(send_all)()
    except Exception:  # never fail the request because of a live copy of its result
        logger.warning("Live events were not delivered", exc_info=True)


def push(events: dict[int, list[dict]]) -> None:
    """Events by staff id, sent once the current transaction is saved."""
    if events:
        transaction.on_commit(
            lambda: _send([(group_of(pk), e) for pk, many in events.items() for e in many])
        )


# ------------------------------------------------ presence, called by the live service


def connect(staff: Staff, channel: str) -> None:
    now = timezone.now()
    LiveConnection.objects.filter(seen_at__lt=now - STALE).delete()
    LiveConnection.objects.update_or_create(
        channel=channel, defaults={"staff": staff, "seen_at": now}
    )
    Staff.objects.filter(pk=staff.pk).update(last_seen=now, left_at=None)


def beat(staff_id: int, channel: str) -> None:
    now = timezone.now()
    LiveConnection.objects.filter(channel=channel).update(seen_at=now)
    Staff.objects.filter(pk=staff_id).update(last_seen=now, left_at=None)


def disconnect(staff_id: int, channel: str) -> None:
    """The person is offline at once, unless another tab or device is still connected."""
    LiveConnection.objects.filter(channel=channel).delete()
    if staff_id not in connected_ids():
        now = timezone.now()
        Staff.objects.filter(pk=staff_id).update(last_seen=now, left_at=now)


def online_count() -> int:
    return sum(person.is_online for person in Staff.objects.filter(is_active=True))
