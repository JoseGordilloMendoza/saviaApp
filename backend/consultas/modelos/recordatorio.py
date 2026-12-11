"""Módulo 3.2 Recordatorio de 24 horas (FR-058): lo que el paciente comió ayer.

Cada ítem guarda una copia de sus nutrientes: cambiar después el alimento no altera el registro.
"""

from django.db import models

from consultas.models import Consulta
from nucleo.historial import historial
from nucleo.modelos import ModeloEspacio


class Recordatorio24h(ModeloEspacio):
    consulta = models.OneToOneField(Consulta, on_delete=models.CASCADE, related_name="recordatorio")
    comentario = models.TextField(blank=True, default="")

    history = historial()

    class Meta:
        verbose_name = "recordatorio de 24 horas"
        verbose_name_plural = "recordatorios de 24 horas"


class ItemRecordatorio(ModeloEspacio):
    consulta = models.ForeignKey(
        Consulta, on_delete=models.CASCADE, related_name="items_recordatorio"
    )
    tiempo_comida = models.CharField(max_length=60)
    tipo = models.CharField(max_length=10, choices=[("alimento", "Alimento"), ("receta", "Receta")])
    alimento = models.ForeignKey(
        "alimentos.Alimento", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    receta = models.ForeignKey(
        "alimentos.Receta", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    nombre = models.CharField(max_length=200)
    cantidad_g = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    porciones = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    nutrientes = models.JSONField(default=dict)

    history = historial()

    class Meta:
        ordering = ["creado_en"]
