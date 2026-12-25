from django.db import migrations

from users.phones import normalize_phone

# role name -> (panel, switches that are on)
# No default opens payroll. Sales is on only for roles that could already dispatch invoices.
DEFAULTS = {
    "Baslyk": ("BOSS", ()),
    "Kommersial Direktor": (
        "KOMMERSIYA_DIR",
        ("salesOrders", "pricesDiscounts", "warehouseStock", "createEdit", "exportExcelPdf"),
    ),
    "Logistikacy": ("LOGISTIKACY", ("warehouseStock", "createEdit", "exportExcelPdf")),
    "Skladcy": ("SKLADCY", ("warehouseStock", "createEdit", "exportExcelPdf")),
    "Satyjy": ("SATYJY", ("salesOrders", "pricesDiscounts", "warehouseStock", "createEdit")),
    "Kassir": ("KASSIR", ("cashRegister", "createEdit", "exportExcelPdf")),
    "Bash Bugalter": ("BUHGALTER", ("cashRegister", "createEdit", "exportExcelPdf")),
    "Suruji": ("ELTIP_BERIJI", ("createEdit",)),
    "Yukci": ("ELTIP_BERIJI", ("createEdit",)),
    "Isgarler Bolumi": ("HR", ("createEdit", "exportExcelPdf")),
    "Operator Tiger": ("", ("salesOrders", "createEdit")),
}


def seed(apps, schema_editor):
    Role = apps.get_model("users", "Role")
    Staff = apps.get_model("users", "Staff")
    for name, (panel, access) in DEFAULTS.items():
        Role.objects.update_or_create(
            name=name, defaults={"panel": panel, "access": dict.fromkeys(access, True)}
        )
    for staff in Staff.objects.exclude(phone_number=None).exclude(phone_number=""):
        phone = normalize_phone(staff.phone_number)
        if phone != staff.phone_number:
            staff.phone_number = phone
            staff.save(update_fields=["phone_number"])


class Migration(migrations.Migration):

    dependencies = [
        ("users", "0006_role_panels_access_and_staff_override"),
    ]

    operations = [
        migrations.RunPython(seed, migrations.RunPython.noop),
    ]
