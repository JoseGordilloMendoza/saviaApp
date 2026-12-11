"""Crea las cinco etiquetas predefinidas para las nutricionistas que ya existían.

Las nuevas las reciben por la señal de `pacientes/etiquetas.py`.
"""

from django.db import migrations

PREDEFINIDAS = (
    "Control de peso",
    "Paciente clínico",
    "Paciente sano",
    "Paciente fitness",
    "Paciente online",
)


def crear(apps, schema_editor):
    Nutricionista = apps.get_model("cuentas", "Nutricionista")
    Etiqueta = apps.get_model("pacientes", "Etiqueta")
    for nutricionista in Nutricionista.objects.all():
        for nombre in PREDEFINIDAS:
            if not Etiqueta.objects.filter(
                nutricionista=nutricionista, nombre__iexact=nombre
            ).exists():
                Etiqueta.objects.create(nutricionista=nutricionista, nombre=nombre)


class Migration(migrations.Migration):
    dependencies = [
        ("pacientes", "0002_etiquetas_y_nota_permanente"),
        ("cuentas", "0001_initial"),
    ]

    operations = [migrations.RunPython(crear, migrations.RunPython.noop)]
