"""Carga la lista común de condiciones y los exámenes estándar de los espacios ya existentes.

Los espacios nuevos reciben los exámenes por la señal de `consultas/senales.py`.
"""

from django.db import migrations

from consultas.datos_iniciales import cargar_condiciones_comunes, cargar_examenes_estandar


def cargar(apps, schema_editor):
    CondicionCatalogo = apps.get_model("consultas", "CondicionCatalogo")
    ExamenCatalogo = apps.get_model("consultas", "ExamenCatalogo")
    Nutricionista = apps.get_model("cuentas", "Nutricionista")
    cargar_condiciones_comunes(CondicionCatalogo)
    for nutricionista in Nutricionista.objects.all():
        cargar_examenes_estandar(ExamenCatalogo, nutricionista)


class Migration(migrations.Migration):
    dependencies = [("consultas", "0003_modulos_clinicos")]
    operations = [migrations.RunPython(cargar, migrations.RunPython.noop)]
