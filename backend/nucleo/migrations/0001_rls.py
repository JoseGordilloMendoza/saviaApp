from django.db import migrations

from nucleo.rls import activar_rls


def activar(apps, schema_editor):
    activar_rls(schema_editor.connection)


class Migration(migrations.Migration):
    """Activa RLS sin políticas en las tablas que ya existan; el resto lo cubre `post_migrate`."""

    initial = True
    dependencies = []
    operations = [migrations.RunPython(activar, migrations.RunPython.noop)]
