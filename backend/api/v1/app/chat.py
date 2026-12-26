"""Team chat: built-in channels by role, plus a direct channel with every colleague."""

from dataclasses import dataclass

from django.db.models import Count, Max
from django.http import Http404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.response import Response

from chat.live import connected_ids, push
from chat.models import Chat, Message
from users.enums import Panel, Roles
from users.models import Staff

from .auth import PANEL_TITLES, display_name
from .common import AppView, short_time
from .notifications import mark_read, notify_message

# id -> (name, panels that take part; None means everyone). Baslyk sees all of them.
BUILT_IN = {
    "ch-general": ("# Umumy", None),
    "ch-sales-warehouse": (
        "# Satuw & Sklad",
        {Panel.SATYJY, Panel.SKLADCY, Panel.KOMMERSIYA_DIR, Panel.ELTIP_BERIJI},
    ),
    "ch-cashier": ("# Kassa", {Panel.KASSIR, Panel.BUHGALTER, Panel.SATYJY}),
}
MESSAGE_LIMIT = 200


class MessageInput(serializers.Serializer):
    text = serializers.CharField(max_length=4000)
    attachmentLabel = serializers.CharField(max_length=255, required=False, allow_blank=True)


@dataclass
class Channel:
    id: str
    name: str
    chat: Chat | None  # None until the first message is written
    peer: Staff | None = None


def role_of(staff: Staff) -> tuple[str, str]:
    panels = staff.get_panels()
    return (panels[0], PANEL_TITLES[panels[0]]) if panels else ("", "")


def dm_name(staff: Staff) -> str:
    label = role_of(staff)[1]
    return f"{display_name(staff)} ({label})" if label else display_name(staff)


def may_join(staff: Staff, slug: str) -> bool:
    panels = BUILT_IN[slug][1]
    return panels is None or bool(panels.intersection(staff.get_panels()))


def direct_chats(staff: Staff) -> dict[int, Chat]:
    """Existing one-to-one rooms of a person, by the other person's id."""
    rooms = Chat.objects.filter(is_group=False, slug=None, participants=staff)
    found = {}
    for room in rooms.prefetch_related("participants").order_by("id"):
        others = [p.pk for p in room.participants.all() if p.pk != staff.pk]
        if len(others) == 1:
            found.setdefault(others[0], room)
    return found


def resolve_channel(staff: Staff, channel_id: str) -> Channel:
    """Find a channel the person may use; anything else looks like it does not exist."""
    if channel_id in BUILT_IN:
        if not may_join(staff, channel_id):
            raise Http404
        return Channel(
            channel_id, BUILT_IN[channel_id][0], Chat.objects.filter(slug=channel_id).first()
        )
    kind, _, pk = channel_id.partition("-")
    if not pk.isdecimal():
        raise Http404
    if kind == "room":
        room = Chat.objects.filter(pk=pk, is_group=True, slug=None, participants=staff).first()
        if room:
            return Channel(channel_id, room.name, room)
    elif kind == "dm" and int(pk) != staff.pk:
        peer = Staff.objects.filter(pk=pk, is_active=True).prefetch_related("roles").first()
        if peer:
            return Channel(channel_id, dm_name(peer), direct_chats(staff).get(peer.pk), peer)
    raise Http404


def open_chat(channel: Channel, staff: Staff) -> Chat:
    if channel.chat is not None:
        return channel.chat
    if channel.peer is None:
        return Chat.objects.get_or_create(
            slug=channel.id, defaults={"name": channel.name, "is_group": True}
        )[0]
    chat = Chat.objects.create(is_group=False, created_by=staff, updated_by=staff)
    chat.participants.set([staff, channel.peer])
    return chat


def readers(chat: Chat) -> list[Staff]:
    """Everyone who can see the chat, the sender included."""
    people = Staff.objects.filter(is_active=True).prefetch_related("roles")
    if chat.slug:
        return [p for p in people if may_join(p, chat.slug)]
    return list(people.filter(chats=chat))


def announce(message: Message) -> None:
    """The bell for direct messages, and a live copy for everyone connected right now."""
    notify_message(message)
    online = connected_ids()
    if not online:
        return
    chat, events = message.chat, {}
    for person in readers(chat):
        if person.pk not in online:
            continue
        if chat.slug:
            channel_id = chat.slug
        elif chat.is_group:
            channel_id = f"room-{chat.pk}"
        else:  # each side knows a direct chat by the other person
            other = message.sender_id
            if person.pk == message.sender_id:
                other = chat.participants.exclude(pk=person.pk).values_list("pk", flat=True).first()
            channel_id = f"dm-{other}"
        events[person.pk] = [
            {
                "type": "message",
                "channelId": channel_id,
                "message": message_payload(message, channel_id, person),
            }
        ]
    push(events)


def send_direct(author: Staff, person: Staff, text: str) -> Message:
    chat = open_chat(resolve_channel(author, f"dm-{person.pk}"), author)
    message = Message.objects.create(chat=chat, sender=author, text=text, created_by=author)
    message.read_by.add(author)
    announce(message)
    return message


def send_to_bosses(author: Staff, text: str) -> int:
    """Write to every Baslyk directly; returns how many received it."""
    bosses = Staff.objects.filter(is_active=True, roles__name=Roles.BASLYK).exclude(pk=author.pk)
    count = 0
    for boss in bosses.distinct():
        send_direct(author, boss, text)
        count += 1
    if not count:
        raise serializers.ValidationError({"detail": "Işjeň Başlyk hasaby tapylmady."})
    return count


def unread_messages(staff: Staff):
    """Messages written by others since the person joined and not opened yet."""
    return (
        Message.objects.filter(created_at__gte=staff.date_joined)
        .exclude(sender=staff)
        .exclude(read_by=staff)
    )


def message_payload(message: Message, channel_id: str, viewer: Staff) -> dict:
    role, label = role_of(message.sender)
    mine = message.sender_id == viewer.pk
    payload = {
        "id": str(message.pk),
        "channelId": channel_id,
        "senderId": str(message.sender_id),
        "senderName": display_name(message.sender),
        "senderRole": role,
        "senderRoleLabel": label,
        "text": message.text,
        "time": short_time(message.created_at),
        # Own messages: has anyone else opened them? Others' messages: opened just now.
        "read": any(p.pk != viewer.pk for p in message.read_by.all()) if mine else True,
    }
    if message.attachment_label:
        payload["attachmentLabel"] = message.attachment_label
    return payload


def presence_text(staff: Staff) -> str:
    if staff.is_online:
        return "Onlaýn"
    if staff.last_seen is None:
        return "Entek girmedi"
    minutes = int((timezone.now() - staff.last_seen).total_seconds() // 60)
    if minutes < 60:
        return f"{minutes} min öň görüldi"
    return f"{short_time(staff.last_seen)} görüldi"


def status_text(staff: Staff, waiting: int) -> str:
    """The app shows this line under a name, so unread messages are named here."""
    text = presence_text(staff)
    return f"{waiting} täze habar • {text}" if waiting else text


@extend_schema(tags=["App: Chat"], responses={200: OpenApiTypes.OBJECT})
class ChannelListView(AppView):
    def get(self, request):
        me = request.user
        colleagues = list(
            Staff.objects.filter(is_active=True)
            .prefetch_related("roles")
            .order_by("first_name", "last_name", "id")
        )
        built_in = {c.slug: c for c in Chat.objects.filter(slug__in=BUILT_IN)}
        rooms = list(Chat.objects.filter(is_group=True, slug=None, participants=me).distinct())
        direct = direct_chats(me)

        chat_ids = [c.pk for c in (*built_in.values(), *rooms, *direct.values())]
        unread = dict(
            unread_messages(me)
            .filter(chat__in=chat_ids)
            .values_list("chat")
            .annotate(n=Count("id", distinct=True))
            .order_by()
        )
        latest = dict(
            Message.objects.filter(chat__in=chat_ids)
            .values_list("chat")
            .annotate(at=Max("created_at"))
            .order_by()
        )

        def payload(channel_id: str, name: str, kind: str, chat: Chat | None, **extra) -> dict:
            data = {
                "id": channel_id,
                "name": name,
                "kind": kind,
                "unreadCount": unread.get(chat.pk, 0) if chat else 0,
                **extra,
            }
            if chat and chat.pk in latest:
                data["lastMessageAt"] = latest[chat.pk].isoformat()
            return data

        groups = [
            payload(slug, name, "group", built_in.get(slug))
            for slug, (name, _) in BUILT_IN.items()
            if may_join(me, slug)
        ] + [payload(f"room-{room.pk}", room.name, "group", room) for room in rooms]
        dms = [
            payload(
                f"dm-{peer.pk}",
                dm_name(peer),
                "dm",
                direct.get(peer.pk),
                peerUserId=str(peer.pk),
                peerRole=role_of(peer)[0],
            )
            for peer in colleagues
            if peer.pk != me.pk
        ]
        dms.sort(key=lambda c: c.get("lastMessageAt", ""), reverse=True)  # stable: rest by name

        waiting = {pk: unread.get(chat.pk, 0) for pk, chat in direct.items()}
        staff = [
            {
                "id": str(person.pk),
                "name": display_name(person),
                "role": role_of(person)[0],
                "roleLabel": role_of(person)[1],
                "online": person.is_online,
                "statusText": status_text(person, waiting.get(person.pk, 0)),
                "unreadCount": waiting.get(person.pk, 0),
            }
            # Whoever wrote something new comes first
            for person in sorted(colleagues, key=lambda p: -waiting.get(p.pk, 0))
        ]
        channels = groups + dms
        return Response(
            {
                "channels": channels,
                "staff": staff,
                "onlineCount": sum(person["online"] for person in staff),
                "totalUnread": sum(channel["unreadCount"] for channel in channels),
            }
        )


@extend_schema(tags=["App: Chat"], responses={200: OpenApiTypes.OBJECT})
class ChannelMessagesView(AppView):
    def get(self, request, channel_id: str):
        """Newest messages, oldest first. Opening a channel marks it as read."""
        channel = resolve_channel(request.user, channel_id)
        messages = []
        if channel.chat is not None:
            unread = unread_messages(request.user).filter(chat=channel.chat)
            link, seen = Message.read_by.through, list(unread.values_list("pk", flat=True))
            link.objects.bulk_create(
                [
                    link(message_id=pk, staff_id=request.user.pk)
                    for pk in seen
                ],
                ignore_conflicts=True,
            )
            mark_read(request.user, chat=channel.chat)
            if seen:  # other tabs and devices of the same person
                push({request.user.pk: [{"type": "unread", "channelId": channel_id, "unreadCount": 0}]})
            messages = (
                Message.objects.filter(chat=channel.chat)
                .select_related("sender")
                .prefetch_related("sender__roles", "read_by")
                .order_by("-created_at", "-id")[:MESSAGE_LIMIT]
            )
        return Response(
            {
                "channelId": channel_id,
                "messages": [
                    message_payload(m, channel_id, request.user) for m in reversed(messages)
                ],
            }
        )

    @extend_schema(request=MessageInput)
    def post(self, request, channel_id: str):
        data = self.read(MessageInput)
        chat = open_chat(resolve_channel(request.user, channel_id), request.user)
        message = Message.objects.create(
            chat=chat,
            sender=request.user,
            text=data["text"],
            attachment_label=data.get("attachmentLabel", ""),
            created_by=request.user,
            updated_by=request.user,
        )
        message.read_by.add(request.user)
        announce(message)
        chat.save(update_fields=["updated_at"])
        return Response(
            {"success": True, "message": message_payload(message, channel_id, request.user)}
        )
