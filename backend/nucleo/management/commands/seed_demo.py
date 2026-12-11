"""Crea dos nutricionistas ficticias para probar en local.

Las contraseñas se generan al azar y se escriben solo en `backend/.env.demo`, que no se sube
al repositorio (constitución II). Los datos son ficticios.
"""

import secrets
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import transaction

from cuentas.models import Nutricionista, Rol, Usuario

DEMO = [
    ("nutricionista1@demo.savia.test", "Nutricionista Demo Uno", "Nutrición clínica"),
    ("nutricionista2@demo.savia.test", "Nutricionista Demo Dos", "Nutrición deportiva"),
]


class Command(BaseCommand):
    help = "Crea dos nutricionistas ficticias y escribe sus contraseñas en backend/.env.demo"

    def add_arguments(self, parser):
        parser.add_argument(
            "--reiniciar",
            action="store_true",
            help="Pone contraseña nueva a las cuentas de demostración que ya existen",
        )

    @transaction.atomic
    def handle(self, *args, **opciones):
        lineas = ["# Cuentas de demostración (datos ficticios). No subir al repositorio."]
        for numero, (correo, nombres, especialidad) in enumerate(DEMO, start=1):
            usuario = Usuario.objects.filter(correo=correo).first()
            contrasena = secrets.token_urlsafe(12)
            if usuario is None:
                usuario = Usuario.objects.create_user(correo, contrasena, rol=Rol.NUTRICIONISTA)
                Nutricionista.objects.create(
                    usuario=usuario,
                    nombres=nombres,
                    especialidad=especialidad,
                    contacto="999000111",
                )
                self.stdout.write(f"Creada: {correo}")
            elif opciones["reiniciar"]:
                usuario.set_password(contrasena)
                usuario.save(update_fields=["password"])
                self.stdout.write(f"Contraseña reiniciada: {correo}")
            else:
                self.stdout.write(f"Ya existía (se conserva su contraseña): {correo}")
                continue
            lineas += [
                f"NUTRICIONISTA_{numero}_CORREO={correo}",
                f"NUTRICIONISTA_{numero}_CLAVE={contrasena}",
            ]

        if len(lineas) > 1:
            destino = Path(settings.BASE_DIR) / ".env.demo"
            destino.write_text("\n".join(lineas) + "\n", encoding="utf-8")
            destino.chmod(0o600)
            self.stdout.write(self.style.SUCCESS(f"Contraseñas escritas en {destino.name}"))
