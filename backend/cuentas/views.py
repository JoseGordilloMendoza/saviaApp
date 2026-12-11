"""Endpoints de sesión (contrato: `auth/`)."""

from django.contrib.auth import get_user_model
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
from rest_framework_simplejwt.tokens import RefreshToken

from nucleo.errores import respuesta_error
from nucleo.permisos import SinAutenticacion

from . import recuperacion
from .serializadores import (
    CambiarContrasenaSerializer,
    ConfirmarRecuperacionSerializer,
    IngresoSerializer,
    RecuperarSerializer,
    RenovacionSerializer,
    UsuarioSerializer,
    emitir_tokens,
    validar_contrasena_nueva,
)

Usuario = get_user_model()


class IngresoVista(APIView):
    permission_classes = [AllowAny]
    authentication_classes = [SinAutenticacion]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "ingreso"

    @extend_schema(request=IngresoSerializer, responses={200: dict}, auth=[])
    def post(self, request):
        serializador = IngresoSerializer(data=request.data, context={"request": request})
        serializador.is_valid(raise_exception=True)
        usuario = serializador.validated_data["usuario"]
        from django.contrib.auth.models import update_last_login

        update_last_login(None, usuario)
        return Response(
            {
                **emitir_tokens(usuario),
                "rol": usuario.rol,
                "usuario": UsuarioSerializer(usuario).data,
            }
        )


class RenovarVista(APIView):
    permission_classes = [AllowAny]
    authentication_classes = [SinAutenticacion]

    @extend_schema(request=RenovacionSerializer, responses={200: dict}, auth=[])
    def post(self, request):
        serializador = RenovacionSerializer(data=request.data)
        serializador.is_valid(raise_exception=True)
        try:
            token = RefreshToken(serializador.validated_data["renovacion"])
            usuario = Usuario.objects.get(pk=token["user_id"], activo=True)
        except (TokenError, Usuario.DoesNotExist):
            return respuesta_error(
                "sin_sesion", "Tu sesión no es válida o venció. Ingresa de nuevo.", 401
            )
        # Rotación: el token usado deja de servir y se entrega uno nuevo
        token.blacklist()
        return Response(emitir_tokens(usuario))


class SalirVista(APIView):
    permission_classes = [AllowAny]
    authentication_classes = [SinAutenticacion]

    @extend_schema(request=RenovacionSerializer, responses={204: None}, auth=[])
    def post(self, request):
        serializador = RenovacionSerializer(data=request.data)
        serializador.is_valid(raise_exception=True)
        try:
            RefreshToken(serializador.validated_data["renovacion"]).blacklist()
        except TokenError:
            pass  # ya vencido o ya invalidado: la sesión igual queda cerrada
        return Response(status=status.HTTP_204_NO_CONTENT)


class YoVista(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses=UsuarioSerializer)
    def get(self, request):
        return Response(UsuarioSerializer(request.user).data)


class CambiarContrasenaVista(APIView):
    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "cambiar_contrasena"

    @extend_schema(request=CambiarContrasenaSerializer, responses={200: dict})
    def post(self, request):
        serializador = CambiarContrasenaSerializer(data=request.data, context={"request": request})
        serializador.is_valid(raise_exception=True)
        usuario = request.user
        usuario.set_password(serializador.validated_data["contrasena_nueva"])
        usuario.save(update_fields=["password"])
        invalidar_sesiones(usuario)
        return Response(emitir_tokens(usuario))


class RecuperarVista(APIView):
    permission_classes = [AllowAny]
    authentication_classes = [SinAutenticacion]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "recuperar"

    @extend_schema(request=RecuperarSerializer, responses={204: None}, auth=[])
    def post(self, request):
        serializador = RecuperarSerializer(data=request.data)
        serializador.is_valid(raise_exception=True)
        recuperacion.enviar_enlace(serializador.validated_data["correo"])
        # Misma respuesta exista o no la cuenta, para no revelar quién tiene cuenta
        return Response(status=status.HTTP_204_NO_CONTENT)


class ConfirmarRecuperacionVista(APIView):
    permission_classes = [AllowAny]
    authentication_classes = [SinAutenticacion]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "recuperar"

    @extend_schema(request=ConfirmarRecuperacionSerializer, responses={204: None}, auth=[])
    def post(self, request):
        serializador = ConfirmarRecuperacionSerializer(data=request.data)
        serializador.is_valid(raise_exception=True)
        datos = serializador.validated_data
        usuario = recuperacion.usuario_de_enlace(datos["uid"], datos["token"])
        if usuario is None:
            return respuesta_error(
                "enlace_invalido", "El enlace no es válido o ya venció. Pide uno nuevo.", 400
            )
        validar_contrasena_nueva(datos["contrasena_nueva"], usuario)
        usuario.set_password(datos["contrasena_nueva"])
        usuario.save(update_fields=["password"])
        invalidar_sesiones(usuario)
        return Response(status=status.HTTP_204_NO_CONTENT)


def invalidar_sesiones(usuario):
    """Invalida todos los tokens de renovación vigentes de la cuenta."""
    for pendiente in OutstandingToken.objects.filter(user=usuario):
        BlacklistedToken.objects.get_or_create(token=pendiente)
