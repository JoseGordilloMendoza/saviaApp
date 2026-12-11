"""Módulo 1.5 Estilo de vida (FR-020, FR-021), con copia desde la consulta anterior."""

import json
from pathlib import Path

from django.db import models
from jsonschema import Draft202012Validator

from consultas.models import Consulta
from consultas.servicios import copia_desde_anterior
from nucleo.historial import historial
from nucleo.modelos import ModeloEspacio

ESQUEMA = json.loads(
    (Path(__file__).resolve().parent.parent / "esquemas" / "estilo_vida_v1.json").read_text(
        encoding="utf-8"
    )
)
VALIDADOR_RESPUESTAS = Draft202012Validator(ESQUEMA)


class ModoActividad(models.TextChoices):
    ESTANDAR = "estandar", "Estándar"
    ESPECIFICO = "especifico", "Específico"


class NivelActividad(models.TextChoices):
    SEDENTARIO = "sedentario", "Sedentario"
    MUY_POCO_ACTIVO = "muy_poco_activo", "Muy poco activo"
    POCO_ACTIVO = "poco_activo", "Poco activo"
    MODERADAMENTE_ACTIVO = "moderadamente_activo", "Moderadamente activo"
    ACTIVO = "activo", "Activo"
    MUY_ACTIVO = "muy_activo", "Muy activo"


class EstiloVida(ModeloEspacio):
    consulta = models.OneToOneField(Consulta, on_delete=models.CASCADE, related_name="estilo_vida")
    respuestas = models.JSONField(default=dict, blank=True)
    modo = models.CharField(
        max_length=12, choices=ModoActividad.choices, default=ModoActividad.ESTANDAR
    )
    nivel = models.CharField(max_length=24, choices=NivelActividad.choices, blank=True, default="")
    # Lista de {tipo, horas}, en múltiplos de 0,5 (modo específico)
    actividades = models.JSONField(default=list, blank=True)

    history = historial()

    class Meta:
        verbose_name_plural = "estilos de vida"


@copia_desde_anterior("estilo_vida")
def copiar_estilo_vida(anterior: Consulta, nueva: Consulta) -> None:
    origen = EstiloVida.objects.filter(consulta=anterior).first()
    if origen is None:
        return
    EstiloVida.objects.create(
        nutricionista=nueva.nutricionista,
        consulta=nueva,
        respuestas=origen.respuestas,
        modo=origen.modo,
        nivel=origen.nivel,
        actividades=origen.actividades,
    )
