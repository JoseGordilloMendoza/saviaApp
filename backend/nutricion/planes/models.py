"""Plan de alimentación (FR-036, FR-037, FR-038).

Un plan nace como borrador, se publica (congela límites y requerimiento) y se reemplaza al
publicar una versión nueva. Cada ítem guarda una **copia** de sus nutrientes: modificar después
un alimento o una receta no altera una dieta ya asignada (FR-033).
"""

from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from consultas.models import Consulta
from nucleo.historial import historial
from nucleo.modelos import ModeloEspacio


class EstadoPlan(models.TextChoices):
    BORRADOR = "borrador", "Borrador"
    PUBLICADO = "publicado", "Publicado"
    REEMPLAZADO = "reemplazado", "Reemplazado"


class PlanAlimentacion(ModeloEspacio):
    consulta = models.ForeignKey(Consulta, on_delete=models.CASCADE, related_name="planes")
    numero_version = models.PositiveSmallIntegerField(default=1)
    estado = models.CharField(
        max_length=12, choices=EstadoPlan.choices, default=EstadoPlan.BORRADOR
    )
    publicado_en = models.DateTimeField(null=True, blank=True)
    # Copias congeladas al publicar
    limites_semaforo = models.JSONField(null=True, blank=True)
    requerimiento = models.JSONField(null=True, blank=True)

    history = historial()

    class Meta:
        ordering = ["numero_version"]
        constraints = [
            models.UniqueConstraint(
                fields=["consulta", "numero_version"], name="una_version_por_consulta"
            )
        ]


class ComidaPlan(ModeloEspacio):
    plan = models.ForeignKey(PlanAlimentacion, on_delete=models.CASCADE, related_name="comidas")
    dia = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(7)])
    tiempo_comida = models.CharField(max_length=60)
    orden = models.PositiveSmallIntegerField(default=0)

    history = historial()

    class Meta:
        ordering = ["dia", "orden", "creado_en"]


class TipoItem(models.TextChoices):
    ALIMENTO = "alimento", "Alimento"
    RECETA = "receta", "Receta"


class ItemPlan(ModeloEspacio):
    comida = models.ForeignKey(ComidaPlan, on_delete=models.CASCADE, related_name="items")
    tipo = models.CharField(max_length=10, choices=TipoItem.choices)
    alimento = models.ForeignKey(
        "alimentos.Alimento", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    receta = models.ForeignKey(
        "alimentos.Receta", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    nombre = models.CharField(max_length=200)
    cantidad_g = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    porciones = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    preparacion = models.TextField(blank=True, default="")
    # Copias al momento de agregar o editar el ítem
    nutrientes = models.JSONField(default=dict)
    pesos = models.JSONField(default=dict)
    ingredientes = models.JSONField(default=list)
    orden = models.PositiveSmallIntegerField(default=0)

    history = historial()

    class Meta:
        ordering = ["orden", "creado_en"]
