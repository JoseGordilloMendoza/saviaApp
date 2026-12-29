"""Serializadores de alimentos, medidas caseras y recetas (historia 4)."""

from decimal import Decimal

from django.db import transaction
from django.db.models import Q
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from nucleo.campos import NumeroDecimal
from nucleo.concurrencia import ConcurrenciaSerializerMixin
from nutricion.calculos import nutrientes as calc

from .models import Alimento, EquivalenciaMedida, FactorPropio, MedidaCasera
from .recetas import IngredienteReceta, Receta


def _visibles(request):
    """Alimentos que la persona puede usar: los comunes y los de su espacio."""
    usuario = getattr(request, "user", None)
    espacio = getattr(usuario, "nutricionista", None)
    if espacio is None:
        return Alimento.objects.none()
    return Alimento.objects.filter(Q(nutricionista__isnull=True) | Q(nutricionista=espacio))


def _num(digitos=9, decimales=2):
    return NumeroDecimal(
        max_digits=digitos,
        decimal_places=decimales,
        required=False,
        allow_null=True,
        min_value=Decimal(0),
    )


class AlimentoSerializer(ConcurrenciaSerializerMixin, serializers.ModelSerializer):
    energia_kcal = _num()
    proteinas_g = _num()
    carbohidratos_g = _num()
    grasas_g = _num()
    fibra_g = _num()
    porcentaje_rendimiento = _num(6, 2)
    factor_correccion = _num(6, 3)
    origen = serializers.SerializerMethodField()
    factor_correccion_propio = serializers.SerializerMethodField()
    porcentaje_rendimiento_propio = serializers.SerializerMethodField()
    medidas = serializers.SerializerMethodField()

    class Meta:
        model = Alimento
        fields = [
            "id",
            "codigo_fuente",
            "nombre",
            "estado",
            "grupo",
            "energia_kcal",
            "proteinas_g",
            "carbohidratos_g",
            "carbohidratos_aproximados",
            "grasas_g",
            "fibra_g",
            "otros_nutrientes",
            "porcentaje_rendimiento",
            "porcentaje_rendimiento_propio",
            "factor_correccion",
            "factor_correccion_propio",
            "crudo_equivalente",
            "fuente",
            "origen",
            "medidas",
            "version",
        ]
        read_only_fields = ["codigo_fuente", "fuente", "carbohidratos_aproximados"]

    @extend_schema_field(OpenApiTypes.STR)
    def get_origen(self, alimento) -> str:
        return "comun" if alimento.es_comun else "propio"

    @extend_schema_field(
        {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "medida": {"type": "string"},
                    "gramos": {"type": "number", "format": "double"},
                },
                "required": ["medida", "gramos"],
            },
        }
    )
    def get_medidas(self, alimento):
        """Medidas caseras con sus gramos para este alimento (comunes y de la persona)."""
        equivalencias = getattr(alimento, "medidas_visibles", None)
        if equivalencias is None:
            espacio = self.context["request"].user.nutricionista
            equivalencias = (
                alimento.medidas.filter(
                    Q(medida__nutricionista__isnull=True) | Q(medida__nutricionista=espacio)
                )
                .select_related("medida")
                .order_by("medida__nombre")
            )
        return [{"medida": e.medida.nombre, "gramos": float(e.gramos)} for e in equivalencias]

    @extend_schema_field(OpenApiTypes.NUMBER)
    def get_factor_correccion_propio(self, alimento):
        propios = self.context.get("factores_propios", {})
        valor = propios.get(alimento.pk)
        return None if valor is None else float(valor)

    @extend_schema_field(OpenApiTypes.NUMBER)
    def get_porcentaje_rendimiento_propio(self, alimento):
        valor = self.context.get("rendimientos_propios", {}).get(alimento.pk)
        return None if valor is None else float(valor)

    def validate_porcentaje_rendimiento(self, valor):
        if valor is not None and not 0 < valor <= 100:
            raise serializers.ValidationError("Debe ser mayor que 0 y hasta 100.")
        return valor

    def validate_factor_correccion(self, valor):
        if valor is not None and valor <= 0:
            raise serializers.ValidationError("Debe ser mayor que 0.")
        return valor

    def validate_crudo_equivalente(self, valor):
        espacio = self.context["request"].user.nutricionista
        if valor is not None and valor.nutricionista_id not in (None, espacio.pk):
            raise serializers.ValidationError("Ese alimento no existe.")
        return valor


class FactorPropioSerializer(serializers.ModelSerializer):
    factor_correccion = NumeroDecimal(max_digits=6, decimal_places=3, min_value=Decimal("0.001"))

    class Meta:
        model = FactorPropio
        fields = ["factor_correccion"]


class RendimientoPropioSerializer(serializers.Serializer):
    porcentaje_rendimiento = NumeroDecimal(
        max_digits=6, decimal_places=2, min_value=Decimal("0.01"), max_value=Decimal(100)
    )


class EquivalenciaSerializer(serializers.Serializer):
    alimento = serializers.PrimaryKeyRelatedField(queryset=Alimento.objects.none())
    gramos = NumeroDecimal(max_digits=8, decimal_places=2, min_value=Decimal("0.01"))
    alimento_nombre = serializers.CharField(read_only=True)
    alimento_estado = serializers.CharField(read_only=True)

    def get_fields(self):
        campos = super().get_fields()
        campos["alimento"].queryset = _visibles(self.context.get("request"))
        return campos


class MedidaCaseraSerializer(ConcurrenciaSerializerMixin, serializers.ModelSerializer):
    equivalencias = EquivalenciaSerializer(many=True, required=False)
    origen = serializers.SerializerMethodField()

    class Meta:
        model = MedidaCasera
        fields = ["id", "nombre", "equivalencias", "origen", "version"]

    @extend_schema_field(OpenApiTypes.STR)
    def get_origen(self, medida) -> str:
        return "comun" if medida.nutricionista_id is None else "propia"

    def to_representation(self, medida):
        datos = super().to_representation(medida)
        datos["equivalencias"] = [
            {
                "alimento": str(e.alimento_id),
                "alimento_nombre": e.alimento.nombre,
                "alimento_estado": e.alimento.estado,
                "gramos": float(e.gramos),
            }
            for e in sorted(medida.equivalencias.all(), key=lambda e: e.alimento.nombre)
        ]
        return datos

    def _guardar_equivalencias(self, medida, equivalencias):
        medida.equivalencias.all().delete()
        vistos = set()
        for fila in equivalencias:
            if fila["alimento"].pk in vistos:
                raise serializers.ValidationError(
                    {"equivalencias": ["Un alimento solo puede aparecer una vez por medida."]}
                )
            vistos.add(fila["alimento"].pk)
            EquivalenciaMedida.objects.create(medida=medida, **fila)

    @transaction.atomic
    def create(self, validated_data):
        equivalencias = validated_data.pop("equivalencias", [])
        validated_data.pop("version", None)
        medida = MedidaCasera.objects.create(**validated_data)
        self._guardar_equivalencias(medida, equivalencias)
        return medida

    def update(self, instance, validated_data):
        equivalencias = validated_data.pop("equivalencias", None)
        medida = super().update(instance, validated_data)
        if equivalencias is not None:
            with transaction.atomic():
                self._guardar_equivalencias(medida, equivalencias)
        return medida


class IngredienteSerializer(serializers.Serializer):
    alimento = serializers.PrimaryKeyRelatedField(queryset=Alimento.objects.none())
    cantidad_g = NumeroDecimal(max_digits=8, decimal_places=2, min_value=Decimal("0.01"))

    def get_fields(self):
        campos = super().get_fields()
        campos["alimento"].queryset = _visibles(self.context.get("request"))
        return campos


def nutrientes_de_receta(receta: Receta) -> dict:
    """Nutrientes totales y por porción, y % de energía (FR-038, FR-039)."""
    aportes = [
        calc.por_cantidad(i.alimento, i.cantidad_g)
        for i in receta.ingredientes.select_related("alimento")
    ]
    total = calc.sumar(aportes)
    return {
        "total": calc.a_respuesta(total),
        "por_porcion": calc.a_respuesta(calc.dividir(total, receta.porciones)),
        "porcentaje_energia": calc.porcentajes_a_respuesta(calc.porcentaje_energia(total)),
    }


class RecetaSerializer(ConcurrenciaSerializerMixin, serializers.ModelSerializer):
    ingredientes = IngredienteSerializer(many=True, required=False)
    nutrientes = serializers.SerializerMethodField()

    class Meta:
        model = Receta
        fields = [
            "id",
            "nombre",
            "preparacion",
            "porciones",
            "ingredientes",
            "nutrientes",
            "version",
        ]

    @extend_schema_field(OpenApiTypes.OBJECT)
    def get_nutrientes(self, receta) -> dict:
        return nutrientes_de_receta(receta)

    def to_representation(self, receta):
        datos = super().to_representation(receta)
        datos["ingredientes"] = [
            {
                "alimento": str(i.alimento_id),
                "nombre": i.alimento.nombre,
                "estado": i.alimento.estado,
                "cantidad_g": float(i.cantidad_g),
            }
            for i in receta.ingredientes.select_related("alimento")
        ]
        return datos

    def _guardar_ingredientes(self, receta, ingredientes):
        receta.ingredientes.all().delete()
        for fila in ingredientes:
            IngredienteReceta.objects.create(receta=receta, **fila)

    @transaction.atomic
    def create(self, validated_data):
        ingredientes = validated_data.pop("ingredientes", [])
        validated_data.pop("version", None)
        receta = Receta.objects.create(**validated_data)
        self._guardar_ingredientes(receta, ingredientes)
        return receta

    def update(self, instance, validated_data):
        ingredientes = validated_data.pop("ingredientes", None)
        receta = super().update(instance, validated_data)
        if ingredientes is not None:
            with transaction.atomic():
                self._guardar_ingredientes(receta, ingredientes)
        return receta
