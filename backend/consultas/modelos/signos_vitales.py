"""Módulo 1.1 Signos vitales (FR-015). Sin copia: se registran en cada consulta."""

from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from consultas.models import Consulta
from nucleo.historial import historial
from nucleo.modelos import ModeloEspacio


class SignosVitales(ModeloEspacio):
    consulta = models.OneToOneField(Consulta, on_delete=models.CASCADE, related_name="signos")
    presion_sistolica = models.PositiveSmallIntegerField(
        null=True, blank=True, validators=[MinValueValidator(40), MaxValueValidator(300)]
    )
    presion_diastolica = models.PositiveSmallIntegerField(
        null=True, blank=True, validators=[MinValueValidator(20), MaxValueValidator(200)]
    )
    glucosa_capilar = models.DecimalField(
        max_digits=5,
        decimal_places=1,
        null=True,
        blank=True,
        validators=[MinValueValidator(10), MaxValueValidator(1000)],
    )
    frecuencia_cardiaca = models.PositiveSmallIntegerField(
        null=True, blank=True, validators=[MinValueValidator(20), MaxValueValidator(300)]
    )
    otros = models.JSONField(default=dict, blank=True)

    history = historial()

    class Meta:
        verbose_name_plural = "signos vitales"
