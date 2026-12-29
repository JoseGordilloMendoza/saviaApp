"""Recetas del espacio de la nutricionista (FR-038)."""

from django.core.validators import MinValueValidator
from django.db import models

from nucleo.historial import historial
from nucleo.modelos import ModeloBase, ModeloEspacio

from .models import Alimento


class Receta(ModeloEspacio):
    nombre = models.CharField(max_length=200)
    preparacion = models.TextField(blank=True, default="")
    porciones = models.PositiveSmallIntegerField(default=1, validators=[MinValueValidator(1)])

    history = historial()

    class Meta:
        ordering = ["nombre"]


class IngredienteReceta(ModeloBase):
    receta = models.ForeignKey(Receta, on_delete=models.CASCADE, related_name="ingredientes")
    alimento = models.ForeignKey(Alimento, on_delete=models.PROTECT, related_name="+")
    cantidad_g = models.DecimalField(
        max_digits=8, decimal_places=2, validators=[MinValueValidator(0.01)]
    )

    history = historial()
