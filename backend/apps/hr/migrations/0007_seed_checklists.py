from datetime import time

from django.db import migrations

M, D, C = "morning", "midday", "closing"
RULE, TIMED, STOCK = "Düzgün boýunça", "Möhletli", "Sklad"

# The duties shown in the app's own sample screens, without the invented names and amounts
DUTIES = {
    "SATYJY": [
        ("Dükany we mebelleri tertibe salmak", RULE, "Sergi zaly", M, time(9),
         "Diwan we oturgyçlary tertiplemek\nÝagtylandyryş we aýnalary barlamak"),
        ("Täze bahalary we aksiýalary barlamak", RULE, "Satuw we Kassa", M, time(9, 30),
         "Täze baha sanawyny açmak\nAksiýa tagtalaryny deňeşdirmek"),
        ("Düýnki gyzyklanan müşderilere jaň etmek", TIMED, "Müşderi gatnaşyklary", M, time(11),
         "Müşderilere jaň edip baha teklibini bermek\nJogaplary bellemek"),
        ("Sklad galyndylaryny barlamak", STOCK, "Sergi zaly we Sklad hasaby", D, time(13),
         "Sergi mebellerini hasaplamak\nTapawudy sklada habar bermek"),
        ("Müşderilerden gelen sargytlary kassire geçirmek", TIMED, "Satuw we Kassa", D, time(14, 30),
         "Sargytlary kassire tabşyrmak\nEltip beriş salgysyny tassyklamak"),
        ("Gün ahyrynda satuw hasabatyny tabşyrmak", TIMED, "Satuw bölümi", C, time(16),
         "Gündelik satuw jemini barlamak\nHasabaty tabşyrmak"),
    ],
    "KASSIR": [
        ("Kassa açyş barlagy", "", "", M, time(9),
         "Başlangyç nagt galyndyny sanamak\nSeýf we kassa gutusyny barlamak"),
        ("Terminal we printer barlagy", "", "", M, time(9, 15),
         "POS terminal test birikmesini barlamak\nÇek printerinde kagyz rulonyny barlamak"),
        ("Gündelik tölegleri deňeşdirmek", "", "", D, time(14, 30),
         "CRM we Logo Tiger çek sanlaryny deňeşdirmek\nTapawut ýokdugyny tassyklamak"),
        ("Kassadaky nagt puly we çekleri barlamak", "", "", D, time(17),
         "Kassadaky nagt pullary aralyk hasaplamak\nPOS slip çeklerini jemlemek"),
        ("Gün ahyry nagt hasaplama we seýfe geçirmek", "", "", C, time(19),
         "Nagt pullary we çekleri hasaplamak\nPOS terminaldan jemi hasabaty çap etmek\n"
         "Nagt puly seýfe geçirmek"),
        ("Z-Atçot ýapmak", "", "", C, time(19, 30), "Z-Atçot ýapmak we arhiwe geçirmek"),
    ],
    "ELTIP_BERIJI": [
        ("Ulagyň ýagdaýyny barlamak (ýangyç, tormoz)", "", "", M, None, ""),
        ("Gurnama gurallaryny barlamak", "", "", M, None, ""),
        ("Ammardan nakladnoýlary we çekleri almak", "", "", M, None, ""),
        ("Müşderiden kabul ediş goluny almak", "", "", D, None, ""),
        ("Mebeliň gurnalan suratyny ýüklemek", "", "", D, None, ""),
        ("Günüň hasabatyny tamamlamak", "", "", C, None, ""),
    ],
}


def seed(apps, schema_editor):
    Template = apps.get_model("hr", "ChecklistTemplate")
    for panel, duties in DUTIES.items():
        for order, (title, category, department, phase, deadline, steps) in enumerate(duties, 1):
            Template.objects.create(
                panel=panel, title=title, category=category, department=department,
                phase=phase, deadline=deadline, steps=steps, order=order,
            )


class Migration(migrations.Migration):
    dependencies = [("hr", "0006_app_step_3_pages")]
    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]
