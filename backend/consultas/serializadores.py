from rest_framework import serializers

from nucleo.concurrencia import ConcurrenciaSerializerMixin
from nutricion.calculos.edad import ETIQUETAS_GRUPO, GrupoEtario

from . import servicios
from .models import Consulta


class ConsultaSerializer(ConcurrenciaSerializerMixin, serializers.ModelSerializer):
    paciente = serializers.UUIDField(source="paciente_id", read_only=True)
    grupo_etario_nombre = serializers.SerializerMethodField()
    duracion_segundos = serializers.IntegerField(read_only=True, allow_null=True)

    class Meta:
        model = Consulta
        fields = [
            "id",
            "paciente",
            "numero",
            "fecha",
            "inicio",
            "fin",
            "grupo_etario",
            "grupo_etario_nombre",
            "estado",
            "duracion_segundos",
            "creado_en",
            "actualizado_en",
        ]
        read_only_fields = [
            "numero",
            "fin",
            "grupo_etario",
            "estado",
            "creado_en",
            "actualizado_en",
        ]

    def get_grupo_etario_nombre(self, consulta) -> str:
        return ETIQUETAS_GRUPO[GrupoEtario(consulta.grupo_etario)]

    def update(self, instance, validated_data):
        fecha = validated_data.get("fecha")
        if fecha is not None:
            # el grupo es el de la fecha de la consulta; se guarda en el mismo cambio
            validated_data["grupo_etario"] = servicios.calcular_grupo(instance.paciente, fecha)
        return super().update(instance, validated_data)


class ConsultaNuevaSerializer(serializers.Serializer):
    """Datos opcionales al crear: por defecto, hoy y la hora actual."""

    fecha = serializers.DateField(required=False)
    inicio = serializers.DateTimeField(required=False)
