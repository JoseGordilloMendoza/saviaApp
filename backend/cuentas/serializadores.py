from django.contrib.auth import get_user_model, password_validation
from django.core.exceptions import ValidationError as ErrorDjango
from drf_spectacular.utils import extend_schema_field
from rest_framework import exceptions, serializers
from rest_framework_simplejwt.tokens import RefreshToken

from .models import Nutricionista

Usuario = get_user_model()


def validar_contrasena_nueva(valor, usuario=None):
    try:
        password_validation.validate_password(valor, usuario)
    except ErrorDjango as error:
        raise serializers.ValidationError(list(error.messages)) from error
    return valor


class NutricionistaSerializer(serializers.ModelSerializer):
    class Meta:
        model = Nutricionista
        fields = ["id", "nombres", "especialidad", "contacto", "limite_inferior", "limite_superior"]
        read_only_fields = fields


class UsuarioSerializer(serializers.ModelSerializer):
    nutricionista = serializers.SerializerMethodField()

    class Meta:
        model = Usuario
        fields = ["id", "correo", "rol", "nutricionista"]
        read_only_fields = fields

    @extend_schema_field(NutricionistaSerializer(allow_null=True))
    def get_nutricionista(self, usuario):
        perfil = getattr(usuario, "nutricionista", None)
        return NutricionistaSerializer(perfil).data if perfil else None


class IngresoSerializer(serializers.Serializer):
    correo = serializers.EmailField()
    contrasena = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, datos):
        from django.contrib.auth import authenticate

        usuario = authenticate(
            request=self.context.get("request"),
            correo=datos["correo"].strip().lower(),
            password=datos["contrasena"],
        )
        if usuario is None or not usuario.activo:
            raise exceptions.AuthenticationFailed(
                "Correo o contraseña incorrectos.", "credenciales_invalidas"
            )
        return {"usuario": usuario}


def emitir_tokens(usuario):
    renovacion = RefreshToken.for_user(usuario)
    renovacion["rol"] = usuario.rol
    return {"acceso": str(renovacion.access_token), "renovacion": str(renovacion)}


class RenovacionSerializer(serializers.Serializer):
    renovacion = serializers.CharField()


class CambiarContrasenaSerializer(serializers.Serializer):
    contrasena_actual = serializers.CharField(trim_whitespace=False)
    contrasena_nueva = serializers.CharField(trim_whitespace=False)

    def validate_contrasena_actual(self, valor):
        if not self.context["request"].user.check_password(valor):
            raise serializers.ValidationError("La contraseña actual no es correcta.")
        return valor

    def validate_contrasena_nueva(self, valor):
        return validar_contrasena_nueva(valor, self.context["request"].user)


class RecuperarSerializer(serializers.Serializer):
    correo = serializers.EmailField()


class ConfirmarRecuperacionSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    contrasena_nueva = serializers.CharField(trim_whitespace=False)
