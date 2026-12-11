"""Módulo 1.3 Medicamentos y suplementos (FR-018), con copia desde la consulta anterior.

Las interacciones con suplementos y alimentos siguen pendientes (P-15).
"""

from django.db import models

from consultas.models import Consulta
from consultas.servicios import copia_desde_anterior
from nucleo.historial import historial
from nucleo.modelos import ModeloEspacio


class Medicamento(ModeloEspacio):
    consulta = models.ForeignKey(Consulta, on_delete=models.CASCADE, related_name="medicamentos")
    nombre_generico = models.CharField(max_length=200)
    marca = models.CharField(max_length=200, blank=True, default="")
    dosis = models.CharField(max_length=100, blank=True, default="")
    frecuencia = models.CharField(max_length=100, blank=True, default="")
    horario = models.CharField(max_length=100, blank=True, default="")
    tiempo_uso = models.CharField(max_length=100, blank=True, default="")

    history = historial()

    class Meta:
        ordering = ["creado_en", "pk"]


class Suplemento(ModeloEspacio):
    consulta = models.ForeignKey(Consulta, on_delete=models.CASCADE, related_name="suplementos")
    tipo = models.CharField(max_length=200)
    descripcion = models.CharField(max_length=300, blank=True, default="")
    cantidad = models.CharField(max_length=100, blank=True, default="")
    frecuencia = models.CharField(max_length=100, blank=True, default="")
    tiempo_uso = models.CharField(max_length=100, blank=True, default="")

    history = historial()

    class Meta:
        ordering = ["creado_en", "pk"]


CAMPOS_MEDICAMENTO = ("nombre_generico", "marca", "dosis", "frecuencia", "horario", "tiempo_uso")
CAMPOS_SUPLEMENTO = ("tipo", "descripcion", "cantidad", "frecuencia", "tiempo_uso")


@copia_desde_anterior("medicamentos")
def copiar_medicamentos(anterior: Consulta, nueva: Consulta) -> None:
    for fila in anterior.medicamentos.all():
        Medicamento.objects.create(
            nutricionista=nueva.nutricionista,
            consulta=nueva,
            **{campo: getattr(fila, campo) for campo in CAMPOS_MEDICAMENTO},
        )
    for fila in anterior.suplementos.all():
        Suplemento.objects.create(
            nutricionista=nueva.nutricionista,
            consulta=nueva,
            **{campo: getattr(fila, campo) for campo in CAMPOS_SUPLEMENTO},
        )
