"""Alimentos, factores propios y medidas caseras (FR-036, FR-040, FR-054).

La base común (`nutricionista` nulo) la cargan los comandos de importación y es de solo lectura
para todas; los alimentos propios pertenecen al espacio de una nutricionista (constitución I).
"""

from django.core.validators import MinValueValidator
from django.db import models

from nucleo.historial import historial
from nucleo.modelos import ModeloBase, ModeloEspacio
from nucleo.texto import normalizar


class EstadoAlimento(models.TextChoices):
    CRUDO = "crudo", "Crudo"
    COCIDO = "cocido", "Cocido"


def _por_100g():
    return models.DecimalField(
        max_digits=9, decimal_places=2, null=True, blank=True, validators=[MinValueValidator(0)]
    )


class Alimento(ModeloBase):
    nutricionista = models.ForeignKey(
        "cuentas.Nutricionista",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="+",
        help_text="Nulo = base común de solo lectura.",
    )
    codigo_fuente = models.CharField(max_length=40, blank=True, default="")
    nombre = models.CharField(max_length=200)
    nombre_busqueda = models.CharField(max_length=200, db_index=True, editable=False)
    estado = models.CharField(max_length=10, choices=EstadoAlimento.choices)
    grupo = models.CharField(max_length=100, blank=True, default="")
    # Valores por 100 g; nulo significa «no disponible» y nunca se trata como cero.
    energia_kcal = _por_100g()
    proteinas_g = _por_100g()
    carbohidratos_g = _por_100g()
    # Verdadero si `carbohidratos_g` son los carbohidratos totales (la fuente no trae los
    # disponibles): el valor es aproximado y la interfaz lo avisa. Falso = disponibles o propio.
    carbohidratos_aproximados = models.BooleanField(default=False)
    grasas_g = _por_100g()
    fibra_g = _por_100g()
    otros_nutrientes = models.JSONField(default=dict, blank=True)
    porcentaje_rendimiento = models.DecimalField(
        max_digits=6, decimal_places=2, null=True, blank=True, validators=[MinValueValidator(0)]
    )
    factor_correccion = models.DecimalField(
        max_digits=6, decimal_places=3, null=True, blank=True, validators=[MinValueValidator(0)]
    )
    crudo_equivalente = models.ForeignKey(
        "self", null=True, blank=True, on_delete=models.SET_NULL, related_name="cocidos"
    )
    fuente = models.CharField(max_length=200, blank=True, default="")

    history = historial()

    class Meta:
        ordering = ["nombre"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(porcentaje_rendimiento__isnull=True)
                | (
                    models.Q(porcentaje_rendimiento__gt=0)
                    & models.Q(porcentaje_rendimiento__lte=100)
                ),
                name="rendimiento_entre_0_y_100",
            ),
            models.CheckConstraint(
                condition=models.Q(factor_correccion__isnull=True)
                | models.Q(factor_correccion__gt=0),
                name="factor_correccion_positivo",
            ),
        ]

    def save(self, *args, **kwargs):
        self.nombre_busqueda = normalizar(self.nombre)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.nombre} ({self.estado})"

    @property
    def es_comun(self) -> bool:
        return self.nutricionista_id is None


class FactorPropio(ModeloEspacio):
    """Factor de corrección de la nutricionista para un alimento de la base común (FR-054)."""

    alimento = models.ForeignKey(Alimento, on_delete=models.CASCADE, related_name="factores")
    factor_correccion = models.DecimalField(
        max_digits=6, decimal_places=3, validators=[MinValueValidator(0.001)]
    )

    history = historial()

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["nutricionista", "alimento"], name="un_factor_propio_por_alimento"
            )
        ]


class RendimientoPropio(ModeloEspacio):
    """Rendimiento privado para un alimento de la base común."""

    alimento = models.ForeignKey(Alimento, on_delete=models.CASCADE, related_name="rendimientos")
    porcentaje_rendimiento = models.DecimalField(max_digits=6, decimal_places=2)

    history = historial()

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["nutricionista", "alimento"], name="un_rendimiento_propio_por_alimento"
            ),
            models.CheckConstraint(
                condition=models.Q(porcentaje_rendimiento__gt=0)
                & models.Q(porcentaje_rendimiento__lte=100),
                name="rendimiento_propio_entre_0_y_100",
            ),
        ]


class MedidaCasera(ModeloBase):
    nutricionista = models.ForeignKey(
        "cuentas.Nutricionista", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    nombre = models.CharField(max_length=100)

    history = historial()

    class Meta:
        ordering = ["nombre"]


class EquivalenciaMedida(ModeloBase):
    """Gramos que pesa una medida casera de un alimento (FR-036)."""

    medida = models.ForeignKey(MedidaCasera, on_delete=models.CASCADE, related_name="equivalencias")
    alimento = models.ForeignKey(Alimento, on_delete=models.CASCADE, related_name="medidas")
    gramos = models.DecimalField(
        max_digits=8, decimal_places=2, validators=[MinValueValidator(0.01)]
    )

    history = historial()

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["medida", "alimento"], name="una_equivalencia")
        ]


from . import recetas  # noqa: E402, F401
