"""Serializadores del plan de alimentación (FR-036 a FR-039)."""

from decimal import Decimal

from django.db.models import Q
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from cuentas.models import Nutricionista
from nucleo.campos import NumeroDecimal
from nucleo.concurrencia import ConcurrenciaSerializerMixin
from nutricion.alimentos.models import Alimento
from nutricion.alimentos.recetas import Receta
from nutricion.calculos import adecuacion as semaforo

from . import servicios
from .models import ComidaPlan, ItemPlan, PlanAlimentacion, TipoItem


def _espacio(serializer):
    return serializer.context["request"].user.nutricionista


class ItemPlanSerializer(ConcurrenciaSerializerMixin, serializers.ModelSerializer):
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
        model = ItemPlan
        fields = [
            "id",
            "comida",
            "tipo",
            "alimento",
            "receta",
            "nombre",
            "cantidad_g",
            "porciones",
            "preparacion",
            "nutrientes",
            "pesos",
            "ingredientes",
            "orden",
            "version",
        ]
        read_only_fields = ["comida", "nombre", "nutrientes", "pesos", "ingredientes"]

    def validate(self, datos):
        espacio = _espacio(self)
        actual = self.instance
        tipo = datos.get("tipo", actual.tipo if actual else None)
        alimento = datos.get("alimento", actual.alimento if actual else None)
        receta = datos.get("receta", actual.receta if actual else None)
        if tipo == TipoItem.ALIMENTO:
            if alimento is None:
                raise serializers.ValidationError({"alimento": ["Elige un alimento."]})
            visible = Alimento.objects.filter(
                Q(nutricionista__isnull=True) | Q(nutricionista=espacio), pk=alimento.pk
            ).exists()
            if not visible:
                raise serializers.ValidationError({"alimento": ["Alimento no encontrado."]})
            cantidad = datos.get("cantidad_g", actual.cantidad_g if actual else None)
            if cantidad is None:
                raise serializers.ValidationError(
                    {"cantidad_g": ["Indica el peso neto en gramos."]}
                )
            datos["receta"] = None
        elif tipo == TipoItem.RECETA:
            if receta is None or receta.nutricionista_id != espacio.pk:
                raise serializers.ValidationError({"receta": ["Receta no encontrada."]})
            porciones = datos.get("porciones", actual.porciones if actual else None)
            if porciones is None:
                raise serializers.ValidationError({"porciones": ["Indica cuántas porciones."]})
            datos["alimento"] = None
        else:
            raise serializers.ValidationError({"tipo": ["Elige alimento o receta."]})
        return datos

    def _recalcular(self, item: ItemPlan) -> ItemPlan:
        contenido = servicios.armar_contenido(
            item.comida.plan,
            tipo=item.tipo,
            alimento=item.alimento,
            receta=item.receta,
            cantidad_g=item.cantidad_g,
            porciones=item.porciones,
        )
        item.nombre = contenido["nombre"]
        item.nutrientes = contenido["nutrientes"]
        item.pesos = contenido["pesos"]
        item.ingredientes = contenido["ingredientes"]
        item.save()
        return item

    def create(self, validated_data):
        return self._recalcular(super().create(validated_data))

    def update(self, instance, validated_data):
        return self._recalcular(super().update(instance, validated_data))


class ComidaPlanSerializer(ConcurrenciaSerializerMixin, serializers.ModelSerializer):
    items = ItemPlanSerializer(many=True, read_only=True)

    class Meta:
        model = ComidaPlan
        fields = ["id", "plan", "dia", "tiempo_comida", "orden", "items", "version"]
        read_only_fields = ["plan"]


class PlanListaSerializer(serializers.ModelSerializer):
    class Meta:
        model = PlanAlimentacion
        fields = ["id", "consulta", "numero_version", "estado", "publicado_en", "version"]
        read_only_fields = fields


class PlanSerializer(PlanListaSerializer):
    comidas = ComidaPlanSerializer(many=True, read_only=True)
    requerimiento = serializers.SerializerMethodField()
    limites_semaforo = serializers.SerializerMethodField()
    por_dia = serializers.SerializerMethodField()

    class Meta(PlanListaSerializer.Meta):
        fields = PlanListaSerializer.Meta.fields + [
            "comidas",
            "requerimiento",
            "limites_semaforo",
            "por_dia",
        ]
        read_only_fields = fields

    @extend_schema_field(OpenApiTypes.OBJECT)
    def get_requerimiento(self, plan):
        return servicios.requerimiento_de(plan)

    @extend_schema_field(OpenApiTypes.OBJECT)
    def get_limites_semaforo(self, plan):
        return servicios.limites_de(plan)

    @extend_schema_field(OpenApiTypes.OBJECT)
    def get_por_dia(self, plan) -> list:
        """Total de nutrientes y adecuación de cada día con comidas (FR-037)."""
        limites = servicios.limites_de(plan)
        requerimiento = servicios.requerimiento_de(plan)
        dias: dict[int, list] = {}
        for comida in plan.comidas.all():
            dias.setdefault(comida.dia, []).extend(comida.items.all())
        salida = []
        for dia in sorted(dias):
            total = servicios.totales(dias[dia])
            salida.append(
                {
                    "dia": dia,
                    "total": total,
                    "adecuacion": servicios.adecuaciones(total, requerimiento, limites),
                }
            )
        return salida


class ConfiguracionSemaforoSerializer(ConcurrenciaSerializerMixin, serializers.ModelSerializer):
    limite_inferior = NumeroDecimal(max_digits=5, decimal_places=1)
    limite_superior = NumeroDecimal(max_digits=5, decimal_places=1)

    class Meta:
        model = Nutricionista
        fields = ["limite_inferior", "limite_superior", "version"]

    def validate(self, datos):
        inferior = datos.get("limite_inferior", self.instance.limite_inferior)
        superior = datos.get("limite_superior", self.instance.limite_superior)
        error = semaforo.limites_validos(inferior, superior)
        if not error and superior > 300:
            error = "El límite superior no puede pasar de 300 %."
        if error:
            raise serializers.ValidationError({"limite_inferior": [error]})
        return datos
