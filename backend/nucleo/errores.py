"""Errores de la API con el formato `{codigo, mensaje, campos}` y mensajes en español."""

from django.core.exceptions import PermissionDenied as PermissionDeniedDjango
from django.http import Http404
from rest_framework import exceptions, status
from rest_framework.response import Response
from rest_framework.views import exception_handler as manejador_drf


class Conflicto(exceptions.APIException):
    """409: edición simultánea o regla de negocio (DNI duplicado, plan publicado...)."""

    status_code = status.HTTP_409_CONFLICT
    default_detail = "La acción choca con el estado actual del registro."
    default_code = "conflicto"

    def __init__(self, mensaje=None, codigo="conflicto", extra=None):
        super().__init__(mensaje, codigo)
        self.extra = extra or {}


def _aplanar(detalle):
    """Convierte el detalle de un error de validación en {campo: [mensajes]}."""
    if isinstance(detalle, dict):
        return {str(clave): _mensajes(valor) for clave, valor in detalle.items()}
    return {"general": _mensajes(detalle)}


def _mensajes(valor):
    if isinstance(valor, (list, tuple)):
        salida = []
        for item in valor:
            salida.extend(_mensajes(item))
        return salida
    if isinstance(valor, dict):
        salida = []
        for clave, item in valor.items():
            salida.extend(f"{clave}: {m}" for m in _mensajes(item))
        return salida
    return [str(valor)]


def manejador_excepciones(exc, contexto):
    if isinstance(exc, Http404):
        exc = exceptions.NotFound()
    elif isinstance(exc, PermissionDeniedDjango):
        exc = exceptions.PermissionDenied()

    respuesta = manejador_drf(exc, contexto)
    if respuesta is None:
        return None  # error interno: lo atiende Django (500)

    codigo_http = respuesta.status_code
    campos = {}
    extra = {}

    if isinstance(exc, exceptions.ValidationError):
        codigo, mensaje = "datos_invalidos", "Hay datos que corregir."
        campos = _aplanar(exc.detail)
    elif isinstance(exc, Conflicto):
        codigo, mensaje = exc.detail.code, str(exc.detail)
        extra = exc.extra
    elif isinstance(exc, (exceptions.NotAuthenticated, exceptions.AuthenticationFailed)):
        codigo = "sin_sesion"
        explicito = isinstance(exc, exceptions.AuthenticationFailed) and getattr(
            exc.detail, "code", None
        ) in {
            "no_active_account",
            "credenciales_invalidas",
        }
        mensaje = (
            str(exc.detail) if explicito else "Tu sesión no es válida o venció. Ingresa de nuevo."
        )
    elif isinstance(exc, exceptions.PermissionDenied):
        codigo, mensaje = "sin_permiso", "Tu cuenta no tiene permiso para esto."
    elif isinstance(exc, exceptions.NotFound):
        codigo, mensaje = "no_encontrado", "No se encontró lo que buscas."
    elif isinstance(exc, exceptions.MethodNotAllowed):
        codigo, mensaje = "metodo_no_permitido", "Esa acción no está disponible aquí."
    elif isinstance(exc, exceptions.Throttled):
        codigo = "demasiados_intentos"
        mensaje = "Hiciste demasiados intentos. Espera un momento e inténtalo de nuevo."
    elif isinstance(exc, exceptions.ParseError):
        codigo, mensaje = "datos_invalidos", "No se pudo leer lo que enviaste."
    else:
        codigo, mensaje = "error", "No se pudo completar la acción."

    respuesta.data = {"codigo": codigo, "mensaje": mensaje, "campos": campos, **extra}
    respuesta.status_code = codigo_http
    return respuesta


def respuesta_error(codigo, mensaje, estado, campos=None):
    return Response({"codigo": codigo, "mensaje": mensaje, "campos": campos or {}}, status=estado)
