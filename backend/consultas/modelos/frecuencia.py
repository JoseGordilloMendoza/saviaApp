"""Módulo 3.3 Frecuencia de consumo (FR-059). El puntaje IAS depende de P-02."""

from django.db import models

from consultas.models import Consulta
from nucleo.historial import historial
from nucleo.modelos import ModeloEspacio


class FrecuenciaConsumo(ModeloEspacio):
    consulta = models.OneToOneField(
        Consulta, on_delete=models.CASCADE, related_name="frecuencia_consumo"
    )
    # {clave de fila de la estructura: diario | casi_diario | semanal | mensual | nunca}
    respuestas = models.JSONField(default=dict, blank=True)
    version_estructura = models.CharField(max_length=40, blank=True, default="")

    history = historial()

    class Meta:
        verbose_name_plural = "frecuencias de consumo"
