from django.contrib.auth.models import Permission
from django.db.models import Count, Q
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import generics, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from api.v1.common.permissions import HasModulePermission, IsBaslyk, IsBaslykOrHR
from users.models import Role, Staff
from .serializers import (
    ChangePasswordSerializer,
    CustomTokenObtainPairSerializer,
    LogoutSerializer,
    PermissionSerializer,
    ProfileUpdateSerializer,
    ResetPasswordSerializer,
    RoleSerializer,
    StaffManageSerializer,
    StaffPermissionUpdateSerializer,
    StaffProfileSerializer,
    StaffTokenRefreshSerializer,
    generate_temporary_password,
)

LOCAL_APP_LABELS = ("users", "hr", "attendance", "crm", "chat", "tiger")


class LoginView(TokenObtainPairView):
    permission_classes = (permissions.AllowAny,)
    serializer_class = CustomTokenObtainPairSerializer


class RefreshTokenView(TokenRefreshView):
    permission_classes = (permissions.AllowAny,)
    serializer_class = StaffTokenRefreshSerializer


class LogoutView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    @extend_schema(request=LogoutSerializer, responses={200: OpenApiTypes.OBJECT})
    def post(self, request):
        serializer = LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"detail": "Successfully logged out."}, status=status.HTTP_200_OK)


class MeView(generics.RetrieveAPIView):
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = StaffProfileSerializer

    def get_object(self):
        return self.request.user

    @extend_schema(request=ProfileUpdateSerializer, responses={200: StaffProfileSerializer})
    def patch(self, request):
        serializer = ProfileUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(StaffProfileSerializer(request.user).data, status=status.HTTP_200_OK)


class ChangePasswordView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    @extend_schema(request=ChangePasswordSerializer, responses={200: OpenApiTypes.OBJECT})
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"detail": "Password updated successfully."}, status=status.HTTP_200_OK)


class PermissionListView(generics.ListAPIView):
    permission_classes = (IsBaslyk,)
    serializer_class = PermissionSerializer

    def get_queryset(self):
        return Permission.objects.select_related("content_type").filter(
            content_type__app_label__in=LOCAL_APP_LABELS
        ).order_by("content_type__app_label", "codename")


class RoleViewSet(viewsets.ModelViewSet):
    permission_classes = (IsBaslyk,)
    serializer_class = RoleSerializer
    queryset = (
        Role.objects.prefetch_related("permissions__content_type")
        .annotate(
            active_staff_count=Count(
                "staff_members", filter=Q(staff_members__is_active=True), distinct=True
            )
        )
        .order_by("name")
    )

    def perform_destroy(self, instance):
        if instance.is_system:
            raise ValidationError({"detail": "Built-in roles cannot be deleted."})
        if instance.staff_members.exists():
            raise ValidationError({"detail": "Move its staff to another role first."})
        instance.delete()


class StaffPermissionUpdateView(generics.GenericAPIView):
    permission_classes = (IsBaslyk,)
    serializer_class = StaffPermissionUpdateSerializer
    queryset = Staff.objects.all()

    def patch(self, request, pk):
        staff = self.get_object()
        serializer = self.get_serializer(instance=staff, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(StaffProfileSerializer(staff).data, status=status.HTTP_200_OK)


class StaffViewSet(viewsets.ModelViewSet):
    queryset = Staff.objects.all()
    serializer_class = StaffManageSerializer
    permission_classes = (IsBaslykOrHR | HasModulePermission,)
    required_permissions = {
        "GET": ("users.view_staff",),
        "POST": ("users.add_staff",),
        "PUT": ("users.change_staff",),
        "PATCH": ("users.change_staff",),
        "DELETE": ("users.delete_staff",),
    }

    def get_queryset(self):
        qs = Staff.objects.prefetch_related("roles").order_by("id")
        role = self.request.query_params.get("role")
        if role:
            qs = qs.filter(roles__name__iexact=role)

        is_active = self.request.query_params.get("is_active")
        if is_active in ("true", "1", "yes"):
            qs = qs.filter(is_active=True)
        elif is_active in ("false", "0", "no"):
            qs = qs.filter(is_active=False)

        search = (self.request.query_params.get("search") or "").strip()
        if search:
            qs = qs.filter(
                Q(username__icontains=search)
                | Q(first_name__icontains=search)
                | Q(last_name__icontains=search)
                | Q(phone_number__icontains=search)
            )
        return qs.distinct()

    def check_object_permissions(self, request, obj):
        super().check_object_permissions(request, obj)
        if (
            request.method not in permissions.SAFE_METHODS
            and obj.is_baslyk
            and not request.user.is_baslyk
        ):
            self.permission_denied(request, message="Only Baslyk can modify a Baslyk account.")

    def perform_destroy(self, instance):
        instance.is_active = False
        instance.save(update_fields=["is_active"])

    @action(detail=True, methods=["post"], url_path="reset-password", permission_classes=[IsBaslykOrHR])
    def reset_password(self, request, pk=None):
        staff = self.get_object()
        if staff.has_finance_access and not request.user.is_baslyk:
            self.permission_denied(
                request, message="Only Baslyk can reset the password of finance staff."
            )
        serializer = ResetPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        chosen = serializer.validated_data.get("new_password")
        password = chosen or generate_temporary_password()
        staff.set_password(password)
        staff.must_change_password = True
        staff.save(update_fields=["password", "must_change_password"])
        staff.end_sessions()
        data = {"detail": "Password reset successfully."}
        if not chosen:
            data["temporary_password"] = password
        return Response(data, status=status.HTTP_200_OK)
