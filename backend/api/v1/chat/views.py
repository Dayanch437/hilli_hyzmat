from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from api.v1.app.chat import announce
from chat.models import Chat, Message
from .serializers import ChatRoomSerializer, MessageSerializer


class ChatRoomViewSet(viewsets.ModelViewSet):
    queryset = Chat.objects.all()
    serializer_class = ChatRoomSerializer
    permission_classes = (permissions.IsAuthenticated,)
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        return (
            Chat.objects.filter(participants=self.request.user)
            .prefetch_related("participants")
            .distinct()
        )

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        participants = list(serializer.validated_data.get("participants", []))
        if request.user not in participants:
            participants.append(request.user)
        is_group = serializer.validated_data.get("is_group", False)

        # Reuse existing 1-on-1 DM room if one already exists
        if not is_group and len(participants) == 2:
            target_ids = {p.id for p in participants}
            candidates = Chat.objects.filter(
                is_group=False, participants=participants[0]
            ).prefetch_related("participants")
            existing = next(
                (c for c in candidates if {p.id for p in c.participants.all()} == target_ids),
                None,
            )
            if existing is not None:
                return Response(self.get_serializer(existing).data, status=status.HTTP_200_OK)

        chat = Chat.objects.create(
            name=serializer.validated_data.get("name", ""),
            is_group=is_group,
            created_by=request.user,
            updated_by=request.user,
        )
        chat.participants.set(participants)
        return Response(self.get_serializer(chat).data, status=status.HTTP_201_CREATED)

    def perform_destroy(self, instance):
        instance.updated_by = self.request.user
        instance.save(update_fields=["updated_by", "updated_at"])
        instance.delete()

    @action(detail=True, methods=["get", "post"], url_path="messages")
    def messages(self, request, pk=None):
        chat = self.get_object()
        if request.method == "GET":
            msgs = chat.messages.select_related("sender").prefetch_related("read_by")
            return Response(MessageSerializer(msgs, many=True).data, status=status.HTTP_200_OK)

        serializer = MessageSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        msg = Message.objects.create(
            chat=chat,
            sender=request.user,
            text=serializer.validated_data["text"],
            created_by=request.user,
            updated_by=request.user,
        )
        msg.read_by.add(request.user)
        announce(msg)
        chat.updated_by = request.user
        chat.save(update_fields=["updated_by", "updated_at"])
        return Response(MessageSerializer(msg).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="read")
    def mark_read(self, request, pk=None):
        chat = self.get_object()
        unread = chat.messages.exclude(read_by=request.user)
        count = 0
        for msg in unread:
            msg.read_by.add(request.user)
            count += 1
        return Response({"marked_read": count}, status=status.HTTP_200_OK)
