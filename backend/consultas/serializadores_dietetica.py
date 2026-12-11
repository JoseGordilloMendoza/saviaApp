"""Módulos 3.1, 3.2 y 3.3: antecedentes, recordatorio de 24 horas y frecuencia (historia 7)."""

import json
from decimal import Decimal
from pathlib import Path

from django.db.models import Q
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema_field
from jsonschema import Draft202012Validator
from rest_framework import serializers

from nucleo.campos import NumeroDecimal
from nucleo.concurrencia import ConcurrenciaSerializerMixin
from nutricion.alimentos.models import Alimento
from nutricion.alimentos.recetas import Receta
from nutricion.calculos import ias
from nutricion.calculos import nutrientes as calc
from nutricion.planes import servicios as planes

from .modelos.antecedentes_dieteticos import VALIDADOR_RESPUESTAS, AntecedentesDieteticos
from .modelos.frecuencia import FrecuenciaConsumo
from .modelos.recordatorio import ItemRecordatorio, Recordatorio24h

VALIDADOR_FRECUENCIA = Draft202012Validator(
    json.loads(
        (Path(__file__).resolve().parent / "esquemas" / "frecuencia_consumo_v1.json").read_text(
            encoding="utf-8"
        )
    )
)


def _validar(validador, valor):
    errores = sorted(validador.iter_errors(valor), key=lambda e: list(e.path))
    if errores:
        ruta = ".".join(str(p) for p in errores[0].path) or "respuestas"
        raise serializers.ValidationError(f"{ruta}: {errores[0].message}")
    return valor


class AntecedentesDieteticosSerializer(ConcurrenciaSerializerMixin, serializers.ModelSerializer):
    class Meta:
        model = AntecedentesDieteticos
        fields = ["id", "respuestas", "version"]

    def validate_respuestas(self, valor):
        return _validar(VALIDADOR_RESPUESTAS, valor)


class FrecuenciaConsumoSerializer(ConcurrenciaSerializerMixin, serializers.ModelSerializer):
    ias = serializers.SerializerMethodField()

    class Meta:
        model = FrecuenciaConsumo
        fields = ["id", "respuestas", "version_estructura", "ias", "version"]

    def validate_respuestas(self, valor):
        return _validar(VALIDADOR_FRECUENCIA, valor)

    @extend_schema_field(OpenApiTypes.OBJECT)
    def get_ias(self, frecuencia) -> dict:
        return ias.calcular(frecuencia.respuestas)


class ItemRecordatorioSerializer(ConcurrenciaSerializerMixin, serializers.ModelSerializer):
    cantidad_g = NumeroDecimal(
        max_digits=8, decimal_places=2, required=False, allow_null=True, min_value=Decimal("0.01")
    )
    porciones = NumeroDecimal(
        max_digits=5, decimal_places=2, required=False, allow_null=True, min_value=Decimal("0.01")
    )
    alimento = serializers.PrimaryKeyRelatedField(
        queryset=Alimento.objects.all(), required=False, allow_null=True
    )
    receta = serializers.PrimaryKeyRelatedField(
        queryset=Receta.objects.all(), required=False, allow_null=True
    )

    class Meta:
        model = ItemRecordatorio
        fields = [
            "id",
            "tiempo_comida",
            "tipo",
            "alimento",
            "receta",
            "nombre",
            "cantidad_g",
            "porciones",
            "nutrientes",
            "version",
        ]
        read_only_fields = ["nombre", "nutrientes"]

    def validate(self, datos):
        espacio = self.context["request"].user.nutricionista
        actual = self.instance
        tipo = datos.get("tipo", actual.tipo if actual else None)
        if tipo == "alimento":
            alimento = datos.get("alimento", actual.alimento if actual else None)
            visible = (
                alimento is not None
                and Alimento.objects.filter(
                    Q(nutricionista__isnull=True) | Q(nutricionista=espacio), pk=alimento.pk
                ).exists()
            )
            if not visible:
                raise serializers.ValidationError({"alimento": ["Elige un alimento."]})
            if datos.get("cantidad_g", actual.cantidad_g if actual else None) is None:
                raise serializers.ValidationError(
                    {"cantidad_g": ["Indica el peso neto en gramos."]}
                )
            datos["receta"] = None
        elif tipo == "receta":
            receta = datos.get("receta", actual.receta if actual else None)
            if receta is None or receta.nutricionista_id != espacio.pk:
                raise serializers.ValidationError({"receta": ["Elige una receta."]})
            if datos.get("porciones", actual.porciones if actual else None) is None:
                raise serializers.ValidationError({"porciones": ["Indica cuántas porciones."]})
            datos["alimento"] = None
        else:
            raise serializers.ValidationError({"tipo": ["Elige alimento o receta."]})
        return datos

    def _recalcular(self, item: ItemRecordatorio) -> ItemRecordatorio:
        contenido = planes.armar_contenido(
            item.consulta,  # trae `nutricionista` y `nutricionista_id`, que es lo que se usa
            tipo=item.tipo,
            alimento=item.alimento,
            receta=item.receta,
            cantidad_g=item.cantidad_g,
            porciones=item.porciones,
        )
        item.nombre = contenido["nombre"]
        item.nutrientes = contenido["nutrientes"]
        item.save()
        return item

    def create(self, validated_data):
        return self._recalcular(super().create(validated_data))

    def update(self, instance, validated_data):
        return self._recalcular(super().update(instance, validated_data))


class RecordatorioSerializer(ConcurrenciaSerializerMixin, serializers.ModelSerializer):
    items = serializers.SerializerMethodField()
    totales = serializers.SerializerMethodField()
    porcentajes = serializers.SerializerMethodField()

    class Meta:
        model = Recordatorio24h
        fields = ["id", "comentario", "items", "totales", "porcentajes", "version"]

    @extend_schema_field(ItemRecordatorioSerializer(many=True))
    def get_items(self, recordatorio):
        items = ItemRecordatorio.objects.filter(consulta=recordatorio.consulta)
        return ItemRecordatorioSerializer(items, many=True, context=self.context).data

    def _total(self, recordatorio):
        items = ItemRecordatorio.objects.filter(consulta=recordatorio.consulta)
        return calc.sumar(planes.de_json(i.nutrientes) for i in items)

    @extend_schema_field(OpenApiTypes.OBJECT)
    def get_totales(self, recordatorio) -> dict:
        """Total del día: kcal y gramos; un valor ausente deja el total «no disponible»."""
        return calc.a_respuesta(self._total(recordatorio))

    @extend_schema_field(OpenApiTypes.OBJECT)
    def get_porcentajes(self, recordatorio) -> dict:
        """% de la energía por macronutriente (Atwater), para el gráfico circular."""
        return calc.porcentajes_a_respuesta(calc.porcentaje_energia(self._total(recordatorio)))
