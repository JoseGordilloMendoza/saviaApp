"""Módulo 3.1 Antecedentes dietéticos (FR-057), con copia desde la consulta anterior."""

import json
from pathlib import Path

from django.db import models
from jsonschema import Draft202012Validator

from consultas.models import Consulta
from consultas.servicios import copia_desde_anterior
from nucleo.historial import historial
from nucleo.modelos import ModeloEspacio

VALIDADOR_RESPUESTAS = Draft202012Validator(
    json.loads(
        (
            Path(__file__).resolve().parent.parent / "esquemas" / "antecedentes_dieteticos_v1.json"
        ).read_text(encoding="utf-8")
    )
)


class AntecedentesDieteticos(ModeloEspacio):
    consulta = models.OneToOneField(
        Consulta, on_delete=models.CASCADE, related_name="antecedentes_dieteticos"
    )
    respuestas = models.JSONField(default=dict, blank=True)

    history = historial()

    class Meta:
        verbose_name_plural = "antecedentes dietéticos"


@copia_desde_anterior("antecedentes_dieteticos")
def copiar_antecedentes(anterior: Consulta, nueva: Consulta) -> None:
    origen = AntecedentesDieteticos.objects.filter(consulta=anterior).first()
    if origen is not None:
        AntecedentesDieteticos.objects.create(
            nutricionista=nueva.nutricionista, consulta=nueva, respuestas=origen.respuestas
        )
