from django.core.management.base import BaseCommand

from users.enums import Roles
from users.models import Role


class Command(BaseCommand):
    help = "Import predefined roles from users.enums.Roles into the database."

    def handle(self, *args, **options):
        created_count = 0
        existing_count = 0

        for role_name in Roles.values:
            _, created = Role.objects.get_or_create(name=role_name)
            if created:
                created_count += 1
                self.stdout.write(self.style.SUCCESS(f"Created role: {role_name}"))
            else:
                existing_count += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"Done. Created: {created_count}, Already existed: {existing_count}."
            )
        )
