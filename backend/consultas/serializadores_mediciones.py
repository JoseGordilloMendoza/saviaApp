"""Serializador de las mediciones básicas y sus cálculos (FR-022, FR-023)."""

from decimal import Decimal

from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from nucleo.campos import NumeroDecimal
from nucleo.concurrencia import ConcurrenciaSerializerMixin
from nutricion.calculos import antropometria as antro
from nutricion.calculos import grasa

from .modelos.mediciones import RANGOS_HABITUALES, MedicionBasica

CAMPOS_MEDIDA = list(RANGOS_HABITUALES)


def _a_numeros(valor):
    """Los cálculos viajan como números JSON, no como texto (Decimal → float)."""
    if isinstance(valor, Decimal):
        return float(valor)
    if isinstance(valor, dict):
        return {k: _a_numeros(v) for k, v in valor.items()}
    if isinstance(valor, list | tuple):
        return [_a_numeros(v) for v in valor]
    return valor


def _campo(digitos=5):
    return NumeroDecimal(max_digits=digitos, decimal_places=1, required=False, allow_null=True)


class MedicionBasicaSerializer(ConcurrenciaSerializerMixin, serializers.ModelSerializer):
    talla_cm = _campo()
    peso_actual = _campo()
    peso_usual = _campo()
    peso_minimo = _campo()
    peso_maximo = _campo()
    cintura = _campo()
    cadera = _campo()
    muneca = _campo()
    diametro_humeral = _campo(4)
    confirmar_fuera_de_rango = serializers.BooleanField(write_only=True, required=False)
    calculos = serializers.SerializerMethodField()

    class Meta:
        model = MedicionBasica
        fields = [
            "id",
            *CAMPOS_MEDIDA,
            "metodo_peso_ideal",
            "confirmar_fuera_de_rango",
            "calculos",
            "version",
        ]

    def validate_metodo_peso_ideal(self, valor):
        if valor and valor not in antro.METODOS_PESO_IDEAL:
            raise serializers.ValidationError("Elige uno de los métodos disponibles.")
        return valor

    def validate(self, datos):
        confirmado = datos.pop("confirmar_fuera_de_rango", False)
        dudosos = {}
        for campo, (minimo, maximo) in RANGOS_HABITUALES.items():
            valor = datos.get(campo)
            if valor is not None and not minimo <= valor <= maximo and not confirmado:
                dudosos[campo] = [
                    f"El valor está fuera de lo habitual ({minimo} a {maximo}). "
                    "Confírmalo para guardarlo."
                ]
        if dudosos:
            raise serializers.ValidationError(dudosos, code="confirmar_medida")
        return datos

    @extend_schema_field(OpenApiTypes.OBJECT)
    def get_calculos(self, medicion) -> dict:
        consulta = medicion.consulta
        paciente = consulta.paciente
        if consulta.grupo_etario != "adulto" or paciente.gestante or paciente.lactancia:
            return {"disponible": False, "motivo": "solo_adultos"}
        sexo, talla = paciente.sexo, medicion.talla_cm
        primera = (
            MedicionBasica.objects.filter(consulta__paciente=paciente)
            .order_by("consulta__numero")
            .first()
        )
        inicial = primera.peso_actual if primera else None
        porcentaje = grasa.porcentaje_grasa(talla, medicion.cintura, sexo)
        promedio = porcentaje["promedio"]["valor"]
        return _a_numeros(
            {
                "disponible": True,
                "imc": antro.imc(medicion.peso_actual, talla),
                "diferencia_peso_usual": antro.diferencia_peso_usual(
                    medicion.peso_actual, medicion.peso_usual
                ),
                "peso_inicial": antro.sin_dato("falta_peso_inicial")
                if inicial is None
                else antro.con_valor(inicial, "kg"),
                "variacion": antro.variacion_peso(medicion.peso_actual, inicial),
                "amplitud": antro.amplitud(medicion.peso_maximo, medicion.peso_minimo),
                "cintura": antro.riesgo_por_cintura(medicion.cintura, sexo),
                "cintura_talla": antro.cintura_talla(medicion.cintura, talla),
                "cintura_cadera": antro.cintura_cadera(medicion.cintura, medicion.cadera, sexo),
                "complexion": antro.complexion(talla, medicion.muneca, sexo),
                "porcentaje_grasa": porcentaje,
                "peso_ideal": antro.peso_ideal(
                    medicion.metodo_peso_ideal, talla, sexo, promedio, medicion.peso_actual
                ),
                "metodos_peso_ideal": list(antro.METODOS_PESO_IDEAL),
            }
        )
