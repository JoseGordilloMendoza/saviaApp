"""Cuentas de la app para el paciente adulto o el tutor de un menor (FR-002, FR-053).

La nutricionista genera una contraseña temporal que se muestra una sola vez; no se guarda
en claro en ningún lado.
"""

import secrets

from django.db import transaction
from rest_framework import serializers

from cuentas.models import Rol, Usuario
from cuentas.views import invalidar_sesiones
from nucleo.errores import Conflicto

from .models import Paciente
from .serializers import es_menor

# Sin caracteres que se confunden al leerlos (0/O, 1/l/I)
_ALFABETO = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def contrasena_temporal(largo: int = 12) -> str:
    return "".join(secrets.choice(_ALFABETO) for _ in range(largo))


def _titular(paciente: Paciente, tutor_id=None):
    """Quién ingresa a la app: el paciente si es adulto, su tutor si es menor."""
    if not es_menor(paciente.fecha_nacimiento):
        if tutor_id is not None:
            raise serializers.ValidationError(
                {"tutor": "Un paciente adulto ingresa con su propia cuenta."}
            )
        return paciente, Rol.PACIENTE
    tutores = list(paciente.tutores.all())
    if not tutores:
        raise serializers.ValidationError({"tutor": "Este paciente menor aún no tiene tutor."})
    if tutor_id is not None:
        elegido = next((t for t in tutores if t.pk == tutor_id), None)
        if elegido is None:
            raise serializers.ValidationError({"tutor": "Ese tutor no está vinculado al paciente."})
        return elegido, Rol.TUTOR
    if len(tutores) > 1:
        raise serializers.ValidationError({"tutor": "Indica de cuál tutor es la cuenta."})
    return tutores[0], Rol.TUTOR


@transaction.atomic
def crear_o_reiniciar(paciente: Paciente, *, correo: str | None = None, tutor_id=None) -> dict:
    titular, rol = _titular(paciente, tutor_id)
    existente = titular.usuario_app.correo if titular.usuario_app_id else ""
    correo = (correo or existente or titular.correo or "").strip().lower()
    if not correo:
        raise serializers.ValidationError(
            {"correo": "Indica el correo con el que ingresará a la app."}
        )

    contrasena = contrasena_temporal()
    usuario = titular.usuario_app
    if usuario is None:
        if Usuario.objects.filter(correo=correo).exists():
            raise Conflicto(
                "Ese correo ya tiene una cuenta.",
                codigo="correo_en_uso",
                extra={"campos": {"correo": ["Ese correo ya tiene una cuenta."]}},
            )
        usuario = Usuario.objects.create_user(correo, contrasena, rol=rol)
        titular.usuario_app = usuario
        titular.save(update_fields=["usuario_app"])
        accion = "creada"
    else:
        if usuario.correo != correo:
            if Usuario.objects.filter(correo=correo).exclude(pk=usuario.pk).exists():
                raise Conflicto(
                    "Ese correo ya tiene una cuenta.",
                    codigo="correo_en_uso",
                    extra={"campos": {"correo": ["Ese correo ya tiene una cuenta."]}},
                )
            usuario.correo = correo
        usuario.set_password(contrasena)
        usuario.save()
        invalidar_sesiones(usuario)  # la contraseña vieja ya no abre ninguna sesión
        accion = "reiniciada"

    return {
        "correo": usuario.correo,
        "rol": rol,
        "accion": accion,
        "contrasena_temporal": contrasena,
    }
