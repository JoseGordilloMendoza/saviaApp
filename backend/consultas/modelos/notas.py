"""Nota de la consulta (FR-014). No se copia a la consulta siguiente."""

from django.db import models

from consultas.models import Consulta
from nucleo.historial import historial
from nucleo.modelos import ModeloEspacio


class NotaConsulta(ModeloEspacio):
    consulta = models.OneToOneField(Consulta, on_delete=models.CASCADE, related_name="nota")
    contenido_html = models.TextField(blank=True, default="")

    history = historial()

    def __str__(self):
        return f"Nota de {self.consulta}"
