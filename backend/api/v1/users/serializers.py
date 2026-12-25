import secrets

from django.contrib.auth.models import Permission
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework_simplejwt.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import (
    TokenObtainPairSerializer,
    TokenRefreshSerializer,
)
from rest_framework_simplejwt.tokens import RefreshToken, TokenError

from users.authentication import PANEL_DISABLED_MESSAGE
from users.enums import AccessKey, Panel, Roles
from users.models import Role, Staff, clean_access
from users.phones import normalize_phone

# No look-alike characters (0/O, 1/l/I): temporary passwords are read out loud or typed once.
TEMP_PASSWORD_ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def generate_temporary_password() -> str:
    return "".join(secrets.choice(TEMP_PASSWORD_ALPHABET) for _ in range(12))


def validate_unique_phone(value: str | None, instance: Staff | None = None) -> str:
    """Phones are login names, so two people cannot share one."""
    phone = normalize_phone(value)
    if phone:
        clash = Staff.objects.filter(phone_number=phone)
        if instance is not None:
            clash = clash.exclude(pk=instance.pk)
        if clash.exists():
            raise serializers.ValidationError("This phone number is already used by another employee.")
    return phone


def validate_access_map(value) -> dict[str, bool]:
    if not isinstance(value, dict):
        raise serializers.ValidationError("Expected an object of permission switches.")
    unknown = sorted(set(value) - set(AccessKey.values))
    if unknown:
        raise serializers.ValidationError(f"Unknown permission switches: {unknown}")
    if not all(isinstance(v, bool) for v in value.values()):
        raise serializers.ValidationError("Permission switches must be true or false.")
    return value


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
    panels = serializers.ListField(source="get_panels", child=serializers.CharField(), read_only=True)
    access = serializers.DictField(source="get_access", child=serializers.BooleanField(), read_only=True)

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
            "panels",
            "access",
            "must_change_password",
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


class ProfileUpdateSerializer(serializers.ModelSerializer):
    """What people may change about themselves. Never roles, switches or Tiger links."""

    class Meta:
        model = Staff
        fields = ("first_name", "last_name", "email", "phone_number")

    def validate_phone_number(self, value):
        return validate_unique_phone(value, self.instance)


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
    panels = serializers.ListField(source="get_panels", child=serializers.CharField(), read_only=True)
    access = serializers.DictField(source="get_access", child=serializers.BooleanField(), read_only=True)
    has_access_override = serializers.SerializerMethodField()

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
            "is_baslyk",
            "panels",
            "access",
            "has_access_override",
            "must_change_password",
            "tiger_salesman_ref",
            "tiger_account_code",
            "is_staff",
            "is_active",
            "date_joined",
        )
        read_only_fields = ("id", "is_baslyk", "must_change_password", "date_joined")
        extra_kwargs = {"username": {"required": False}}

    def get_has_access_override(self, obj) -> bool:
        return obj.access_override is not None

    def validate_phone_number(self, value):
        return validate_unique_phone(value, self.instance)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        # Shown once, right after creation; only the hash is stored.
        temporary = getattr(instance, "_temporary_password", None)
        if temporary:
            data["temporary_password"] = temporary
        return data

    def validate_password(self, value):
        validate_password(value)
        return value

    def validate(self, attrs):
        if self.instance is None and not attrs.get("username"):
            username = (attrs.get("phone_number") or "").lstrip("+")
            if not username:
                raise serializers.ValidationError(
                    {"username": "Provide a username or a phone number."}
                )
            if Staff.objects.filter(username=username).exists():
                raise serializers.ValidationError(
                    {"phone_number": "An employee with this phone number already exists."}
                )
            attrs["username"] = username

        # Prevent privilege escalation: only Baslyk may hand out Baslyk or admin-site access
        request = self.context.get("request")
        if not getattr(getattr(request, "user", None), "is_baslyk", False):
            if any(role.name == Roles.BASLYK for role in attrs.get("roles", [])):
                raise serializers.ValidationError(
                    {"role_ids": "Only Baslyk can assign the Baslyk role."}
                )
            current_roles = set(self.instance.roles.all()) if self.instance else set()
            added = set(attrs.get("roles", [])) - current_roles
            if any(role.is_finance for role in added):
                raise serializers.ValidationError(
                    {"role_ids": "Only Baslyk can assign a finance role."}
                )
            if self.instance and attrs.get("password") and self.instance.has_finance_access:
                raise serializers.ValidationError(
                    {"password": "Only Baslyk can set the password of finance staff."}
                )
            current_is_staff = getattr(self.instance, "is_staff", False)
            if attrs.get("is_staff", current_is_staff) != current_is_staff:
                raise serializers.ValidationError(
                    {"is_staff": "Only Baslyk can change admin access."}
                )
        return attrs

    def create(self, validated_data):
        roles = validated_data.pop("roles", [])
        password = validated_data.pop("password", None)
        temporary = None if password else generate_temporary_password()
        username = validated_data.pop("username")
        email = validated_data.pop("email", "")
        staff = Staff.objects.create_user(
            username=username,
            email=email,
            password=password or temporary,
            must_change_password=True,
            **validated_data,
        )
        if roles:
            staff.roles.set(roles)
        staff._temporary_password = temporary
        return staff

    def update(self, instance, validated_data):
        roles = validated_data.pop("roles", None)
        password = validated_data.pop("password", None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        if password:
            instance.set_password(password)
            instance.must_change_password = True
        instance.save()
        if roles is not None:
            instance.roles.set(roles)
        return instance


class ResetPasswordSerializer(serializers.Serializer):
    """Leave new_password out to get a generated temporary password back."""

    new_password = serializers.CharField(write_only=True, required=False)

    def validate_new_password(self, value):
        validate_password(value)
        return value


def resolve_login_name(login: str) -> str:
    """Accept a username or a phone number written in any common way."""
    login = login.strip()
    if Staff.objects.filter(username=login).exists():
        return login
    phone = normalize_phone(login)
    if phone.startswith("+993"):
        usernames = Staff.objects.filter(phone_number=phone).values_list("username", flat=True)[:2]
        if len(usernames) == 1:
            return usernames[0]
    return login


class StaffTokenRefreshSerializer(TokenRefreshSerializer):
    def validate(self, attrs):
        token = self.token_class(attrs["refresh"])
        staff = Staff.objects.filter(pk=token.payload.get("user_id")).first()
        if staff is None or not staff.is_session_valid(token) or staff.is_locked_out:
            raise AuthenticationFailed("Session has ended.", code="session_ended")
        return super().validate(attrs)


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["epoch"] = user.session_epoch
        return token

    def validate(self, attrs):
        attrs["username"] = resolve_login_name(attrs["username"])
        data = super().validate(attrs)
        if self.user.is_locked_out:
            raise AuthenticationFailed(PANEL_DISABLED_MESSAGE, code="panel_disabled")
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
        user.must_change_password = False
        user.save(update_fields=["password", "must_change_password"])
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
    access = serializers.JSONField(required=False)
    is_system = serializers.BooleanField(read_only=True)
    staff_count = serializers.SerializerMethodField()

    class Meta:
        model = Role
        fields = (
            "id",
            "name",
            "panel",
            "is_enabled",
            "access",
            "is_system",
            "staff_count",
            "permissions",
            "permission_codes",
        )

    def get_staff_count(self, obj) -> int:
        count = getattr(obj, "active_staff_count", None)
        return obj.staff_members.filter(is_active=True).count() if count is None else count

    def validate_access(self, value):
        value = validate_access_map(value)
        current = self.instance.access if self.instance else {}
        return clean_access({**(current or {}), **value})

    def validate(self, attrs):
        role = self.instance
        if role and role.is_system and attrs.get("name", role.name) != role.name:
            raise serializers.ValidationError({"name": "Built-in roles cannot be renamed."})
        if role and role.name == Roles.BASLYK:
            if {"access", "panel"} & set(attrs) or attrs.get("is_enabled") is False:
                raise serializers.ValidationError("The Baslyk role always has full access.")
        elif attrs.get("panel") == Panel.BOSS:
            raise serializers.ValidationError({"panel": "Only the Baslyk role can use this panel."})
        return attrs

    def to_representation(self, instance):
        data = super().to_representation(instance)
        is_baslyk = instance.name == Roles.BASLYK
        data["access"] = (
            dict.fromkeys(AccessKey.values, True) if is_baslyk else clean_access(instance.access)
        )
        return data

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
    """`access` sets personal switches; null returns the person to their role's switches."""

    permissions = serializers.ListField(child=serializers.CharField(), required=False)
    access = serializers.JSONField(required=False, allow_null=True)

    def validate_access(self, value):
        return None if value is None else clean_access(validate_access_map(value))

    def validate(self, attrs):
        if not attrs:
            raise serializers.ValidationError("Provide 'permissions' or 'access'.")
        if "access" in attrs and self.instance.is_baslyk:
            raise serializers.ValidationError({"access": "Baslyk always has full access."})
        return attrs

    def validate_permissions(self, value):
        return resolve_permission_codes(value)

    def update(self, instance, validated_data):
        if "permissions" in validated_data:
            instance.user_permissions.set(validated_data["permissions"])
        if "access" in validated_data:
            instance.access_override = validated_data["access"]
            instance.save(update_fields=["access_override"])
        return instance
