"""Control de ediciones simultáneas (research R-06).

Todo `PATCH` debe enviar el campo `version` que leyó. Si otro cambio llegó antes, la API
responde 409 con la versión actual para que la persona elija cuál conservar.
"""

from django.db import transaction
from rest_framework import serializers

from .errores import Conflicto


class ConcurrenciaSerializerMixin:
    def get_fields(self):
        campos = super().get_fields()
        campos["version"] = serializers.IntegerField(required=False, min_value=1)
        return campos

    def create(self, validated_data):
        validated_data.pop("version", None)
        return super().create(validated_data)

    def update(self, instance, validated_data):
        version = validated_data.pop("version", None)
        if version is None:
            raise serializers.ValidationError(
                {"version": ["Falta la versión que leíste (campo version)."]}
            )
        with transaction.atomic():
            actual = type(instance).objects.select_for_update().get(pk=instance.pk)
            if actual.version != version:
                raise Conflicto(
                    "Otro cambio se guardó antes que el tuyo. Revisa la versión actual.",
                    codigo="version_vieja",
                    extra={
                        "version_actual": actual.version,
                        "actual": type(self)(actual, context=self.context).data,
                    },
                )
            return super().update(instance, validated_data)
