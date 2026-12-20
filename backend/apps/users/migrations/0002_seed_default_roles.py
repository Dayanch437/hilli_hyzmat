from django.db import migrations

from users.enums import Roles


def seed_default_roles(apps, schema_editor):
    Role = apps.get_model("users", "Role")
    for role_name in Roles.values:
        Role.objects.get_or_create(name=role_name)


def unseed_default_roles(apps, schema_editor):
    Role = apps.get_model("users", "Role")
    Role.objects.filter(name__in=Roles.values).delete()


class Migration(migrations.Migration):

    dependencies = [
        ("users", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(seed_default_roles, unseed_default_roles),
    ]
