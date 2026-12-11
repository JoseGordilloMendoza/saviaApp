"""Permisos por rol. El administrador solo usa el panel de Django: en la API recibe 403."""

from rest_framework.permissions import BasePermission

from cuentas.models import Rol


class _PorRol(BasePermission):
    roles: tuple = ()

    def has_permission(self, request, view):
        usuario = request.user
        return bool(
            usuario and usuario.is_authenticated and usuario.activo and usuario.rol in self.roles
        )


class EsNutricionista(_PorRol):
    """Nutricionista activa con su perfil; trabaja solo en su espacio."""

    roles = (Rol.NUTRICIONISTA,)

    def has_permission(self, request, view):
        return super().has_permission(request, view) and hasattr(request.user, "nutricionista")


class EsPacienteOTutor(_PorRol):
    """Cuenta de la app: paciente adulto o tutor de un menor."""

    roles = (Rol.PACIENTE, Rol.TUTOR)


class EsAdministrador(_PorRol):
    roles = (Rol.ADMINISTRADOR,)


class SinAutenticacion:
    """Para endpoints públicos (ingreso, recuperar): no lee el token, pero conserva el
    encabezado `WWW-Authenticate` para que un error de credenciales sea 401 y no 403."""

    def authenticate(self, request):
        return None

    def authenticate_header(self, request):
        return "Bearer"
