from django.db.models import Q
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from api.v1.common.permissions import IsOwnerOrManager, has_access, has_perm_code
from hr.enums import Status
from hr.models import Task
from users.enums import AccessKey
from .serializers import TaskSerializer


class TaskViewSet(viewsets.ModelViewSet):
    queryset = Task.objects.all()
    serializer_class = TaskSerializer
    permission_classes = (permissions.IsAuthenticated, IsOwnerOrManager)
    manager_permissions = ("hr.change_task", "hr.delete_task")

    def get_queryset(self):
        user = self.request.user
        qs = Task.objects.select_related("created_by").prefetch_related("assigned_to")

        if not (user.is_baslyk or has_perm_code(user, "hr.change_task")):
            qs = qs.filter(
                Q(assigned_to=user) | Q(created_by=user) | Q(is_public=True)
            ).distinct()

        status_param = self.request.query_params.get("status")
        if status_param:
            qs = qs.filter(status=status_param)

        is_public = self.request.query_params.get("is_public")
        if is_public in ("true", "1", "yes"):
            qs = qs.filter(is_public=True)
        elif is_public in ("false", "0", "no"):
            qs = qs.filter(is_public=False)

        if self.request.query_params.get("mine") in ("true", "1", "yes"):
            qs = qs.filter(assigned_to=user)

        search = (self.request.query_params.get("search") or "").strip()
        if search:
            qs = qs.filter(Q(title__icontains=search) | Q(description__icontains=search))

        return qs

    def check_object_permissions(self, request, obj):
        # Public tasks are readable by everyone; changing them still needs ownership
        if (
            obj.is_public
            and request.method in permissions.SAFE_METHODS
            and request.user.is_authenticated
        ):
            return
        super().check_object_permissions(request, obj)
        if request.method == "DELETE" and not (
            has_access(request.user, AccessKey.DELETE_DATA)
            or has_perm_code(request.user, "hr.delete_task")
        ):
            self.permission_denied(request, message="You are not allowed to delete data.")

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user, updated_by=self.request.user)

    def perform_update(self, serializer):
        serializer.save(updated_by=self.request.user)

    def perform_destroy(self, instance):
        instance.updated_by = self.request.user
        instance.save(update_fields=["updated_by", "updated_at"])
        instance.delete()

    @action(detail=True, methods=["post"], permission_classes=[permissions.IsAuthenticated])
    def take(self, request, pk=None):
        task = self.get_object()
        if not task.is_public and not IsOwnerOrManager().has_object_permission(request, self, task):
            return Response({"detail": "Permission denied."}, status=status.HTTP_403_FORBIDDEN)
        if task.status in (Status.COMPLETED, Status.CANCELLED):
            return Response(
                {"detail": f"Cannot take a task with status '{task.status}'."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        task.take(request.user)
        return Response(self.get_serializer(task).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"])
    def leave(self, request, pk=None):
        task = self.get_object()
        task.leave(request.user)
        return Response(self.get_serializer(task).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"])
    def finish(self, request, pk=None):
        task = self.get_object()
        if task.status == Status.CANCELLED:
            return Response(
                {"detail": "Cannot finish a cancelled task."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        mine = task.progress.filter(staff=request.user).first() if task.is_directive else None
        if mine is not None:
            # One recipient of a shared directive must not close it for the others
            mine.complete()
            task.refresh_from_db()
        else:
            task.finish()
        return Response(self.get_serializer(task).data, status=status.HTTP_200_OK)
