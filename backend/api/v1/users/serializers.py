from django.contrib.auth.models import Permission
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.tokens import RefreshToken, TokenError

from users.enums import Roles
from users.models import Role, Staff


def resolve_permission_codes(codes: list[str]) -> list[Permission]:
    """Resolve ['app_label.codename', ...] strings into Permission objects."""
    if not codes:
        return []

    parsed = []
    invalid = []
    for code in codes:
        if "." not in code:
            invalid.append(code)
            continue
        app_label, codename = code.split(".", 1)
        parsed.append((app_label, codename))

    if invalid:
        raise serializers.ValidationError(
            f"Invalid permission format (expected 'app_label.codename'): {invalid}"
        )

    all_perms = {
        (p.content_type.app_label, p.codename): p
        for p in Permission.objects.select_related("content_type").filter(
            content_type__app_label__in={app for app, _ in parsed},
            codename__in={name for _, name in parsed},
        )
    }

    missing = [f"{app}.{name}" for app, name in parsed if (app, name) not in all_perms]
    if missing:
        raise serializers.ValidationError(f"Unknown permissions: {missing}")

    return [all_perms[pair] for pair in parsed]


class StaffProfileSerializer(serializers.ModelSerializer):
    roles = serializers.SlugRelatedField(many=True, read_only=True, slug_field="name")
    permissions = serializers.SerializerMethodField()

    class Meta:
        model = Staff
        fields = (
            "id",
            "username",
            "email",
            "phone_number",
            "first_name",
            "last_name",
            "roles",
            "is_baslyk",
            "tiger_salesman_ref",
            "tiger_account_code",
            "permissions",
            "is_staff",
            "is_active",
            "date_joined",
        )
        read_only_fields = fields

    def get_permissions(self, obj) -> list[str]:
        return obj.get_effective_permissions()


class StaffManageSerializer(serializers.ModelSerializer):
    roles = serializers.SlugRelatedField(many=True, read_only=True, slug_field="name")
    role_ids = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=Role.objects.all(),
        source="roles",
        required=False,
        write_only=True,
    )
    password = serializers.CharField(write_only=True, required=False)

    class Meta:
        model = Staff
        fields = (
            "id",
            "username",
            "password",
            "email",
            "phone_number",
            "first_name",
            "last_name",
            "roles",
            "role_ids",
            "tiger_salesman_ref",
            "tiger_account_code",
            "is_staff",
            "is_active",
            "date_joined",
        )
        read_only_fields = ("id", "date_joined")

    def validate_password(self, value):
        validate_password(value)
        return value

    def validate(self, attrs):
        if self.instance is None and not attrs.get("password"):
            raise serializers.ValidationError({"password": "Password is required when creating staff."})

        # Prevent privilege escalation: only Baslyk may hand out Baslyk or admin-site access
        request = self.context.get("request")
        if not getattr(getattr(request, "user", None), "is_baslyk", False):
            if any(role.name == Roles.BASLYK for role in attrs.get("roles", [])):
                raise serializers.ValidationError(
                    {"role_ids": "Only Baslyk can assign the Baslyk role."}
                )
            current_is_staff = getattr(self.instance, "is_staff", False)
            if attrs.get("is_staff", current_is_staff) != current_is_staff:
                raise serializers.ValidationError(
                    {"is_staff": "Only Baslyk can change admin access."}
                )
        return attrs

    def create(self, validated_data):
        roles = validated_data.pop("roles", [])
        password = validated_data.pop("password")
        username = validated_data.pop("username")
        email = validated_data.pop("email", "")
        staff = Staff.objects.create_user(
            username=username,
            email=email,
            password=password,
            **validated_data,
        )
        if roles:
            staff.roles.set(roles)
        return staff

    def update(self, instance, validated_data):
        roles = validated_data.pop("roles", None)
        password = validated_data.pop("password", None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        if password:
            instance.set_password(password)
        instance.save()
        if roles is not None:
            instance.roles.set(roles)
        return instance


class ResetPasswordSerializer(serializers.Serializer):
    new_password = serializers.CharField(write_only=True)

    def validate_new_password(self, value):
        validate_password(value)
        return value


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)
        data["user"] = StaffProfileSerializer(self.user).data
        return data


class LogoutSerializer(serializers.Serializer):
    refresh = serializers.CharField()

    def validate(self, attrs):
        self.token = attrs["refresh"]
        return attrs

    def save(self, **kwargs):
        try:
            RefreshToken(self.token).blacklist()
        except TokenError as exc:
            raise serializers.ValidationError({"refresh": "Invalid or expired token."}) from exc


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True)

    def validate_old_password(self, value):
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value

    def validate_new_password(self, value):
        validate_password(value, user=self.context["request"].user)
        return value

    def save(self, **kwargs):
        user = self.context["request"].user
        user.set_password(self.validated_data["new_password"])
        user.save(update_fields=["password"])
        return user


class PermissionSerializer(serializers.ModelSerializer):
    app_label = serializers.CharField(source="content_type.app_label", read_only=True)
    model = serializers.CharField(source="content_type.model", read_only=True)
    code = serializers.SerializerMethodField()

    class Meta:
        model = Permission
        fields = ("id", "app_label", "model", "codename", "code", "name")

    def get_code(self, obj) -> str:
        return f"{obj.content_type.app_label}.{obj.codename}"


class RoleSerializer(serializers.ModelSerializer):
    permissions = serializers.ListField(
        child=serializers.CharField(),
        required=False,
        write_only=True,
    )
    permission_codes = serializers.SerializerMethodField(read_only=True)

    class Meta:
        model = Role
        fields = ("id", "name", "permissions", "permission_codes")

    def get_permission_codes(self, obj) -> list[str]:
        return sorted(
            f"{p.content_type.app_label}.{p.codename}"
            for p in obj.permissions.select_related("content_type").all()
        )

    def validate_permissions(self, value):
        return resolve_permission_codes(value)

    def create(self, validated_data):
        perms = validated_data.pop("permissions", [])
        role = super().create(validated_data)
        if perms:
            role.permissions.set(perms)
        return role

    def update(self, instance, validated_data):
        perms = validated_data.pop("permissions", None)
        role = super().update(instance, validated_data)
        if perms is not None:
            role.permissions.set(perms)
        return role


class StaffPermissionUpdateSerializer(serializers.Serializer):
    permissions = serializers.ListField(child=serializers.CharField())

    def validate_permissions(self, value):
        return resolve_permission_codes(value)

    def update(self, instance, validated_data):
        instance.user_permissions.set(validated_data["permissions"])
        return instance
