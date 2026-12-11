"""Diagnóstico PES y requerimientos (módulos 4.1 y 4.2)."""

from decimal import Decimal

from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from nucleo.campos import NumeroDecimal
from nucleo.concurrencia import ConcurrenciaSerializerMixin
from nutricion.calculos import antropometria as antro
from nutricion.calculos import diagnostico as calculo_pes

from .modelos.diagnostico import DiagnosticoPES, Requerimiento
from .modelos.mediciones import MedicionBasica


def _adulto(consulta) -> bool:
    paciente = consulta.paciente
    return consulta.grupo_etario == "adulto" and not (paciente.gestante or paciente.lactancia)


class DiagnosticoPESSerializer(ConcurrenciaSerializerMixin, serializers.ModelSerializer):
    borrador_automatico = serializers.SerializerMethodField()

    class Meta:
        model = DiagnosticoPES
        fields = [
            "id",
            "problema",
            "etiologia",
            "signos_sintomas",
            "objetivo",
            "metas",
            "estado",
            "borrador_automatico",
            "version",
        ]
        read_only_fields = ["estado"]

    def validate_metas(self, valor):
        if not isinstance(valor, list) or not all(isinstance(m, str) for m in valor):
            raise serializers.ValidationError("Las metas son una lista de textos.")
        return [m.strip() for m in valor if m.strip()]

    @extend_schema_field(OpenApiTypes.OBJECT)
    def get_borrador_automatico(self, diagnostico) -> dict:
        consulta = diagnostico.consulta
        medicion = MedicionBasica.objects.filter(consulta=consulta).first()
        imc = cintura = None
        if medicion:
            imc = antro.imc(medicion.peso_actual, medicion.talla_cm)
            cintura = antro.riesgo_por_cintura(medicion.cintura, consulta.paciente.sexo)
        return calculo_pes.borrador(adulto=_adulto(consulta), imc=imc, cintura=cintura)

    def update(self, instance, validated_data):
        # Un cambio después de confirmar vuelve a pedir la confirmación de la nutricionista
        if instance.estado == "confirmado":
            validated_data["estado"] = "borrador"
        return super().update(instance, validated_data)


def _cantidad(digitos=8, decimales=1):
    return NumeroDecimal(
        max_digits=digitos,
        decimal_places=decimales,
        required=False,
        allow_null=True,
        min_value=Decimal(0),
    )


class RequerimientoSerializer(ConcurrenciaSerializerMixin, serializers.ModelSerializer):
    energia_kcal = _cantidad()
    proteinas_g = _cantidad()
    carbohidratos_g = _cantidad()
    grasas_g = _cantidad()
    agua_ml = _cantidad()
    por_kg = serializers.SerializerMethodField()

    class Meta:
        model = Requerimiento
        fields = [
            "id",
            "energia_kcal",
            "proteinas_g",
            "carbohidratos_g",
            "grasas_g",
            "agua_ml",
            "origen",
            "por_kg",
            "version",
        ]

    @extend_schema_field(OpenApiTypes.OBJECT)
    def get_por_kg(self, requerimiento) -> dict:
        """Macronutrientes en g/kg de peso actual (FR-035). Sin peso: `falta_peso`."""
        medicion = MedicionBasica.objects.filter(consulta=requerimiento.consulta).first()
        peso = medicion.peso_actual if medicion else None
        salida = {}
        for clave in ("proteinas_g", "carbohidratos_g", "grasas_g"):
            valor = getattr(requerimiento, clave)
            if peso is None:
                salida[clave] = {"valor": None, "motivo": "falta_peso"}
            elif valor is None:
                salida[clave] = {"valor": None, "motivo": "no_disponible"}
            else:
                salida[clave] = {
                    "valor": float(round(Decimal(valor) / Decimal(peso), 2)),
                    "unidad": "g/kg",
                }
        return salida
