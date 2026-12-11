"""Módulo 4.1 Diagnóstico PES (FR-034) y 4.2 Requerimientos (FR-035).

El borrador automático del diagnóstico llega con las reglas de la clienta (P-09); mientras tanto
se llena a mano. Los requerimientos se ingresan a mano en esta versión (P-18).
"""

from django.core.validators import MinValueValidator
from django.db import models

from consultas.models import Consulta
from consultas.servicios import copia_desde_anterior
from nucleo.historial import historial
from nucleo.modelos import ModeloEspacio


class EstadoDiagnostico(models.TextChoices):
    BORRADOR = "borrador", "Borrador"
    CONFIRMADO = "confirmado", "Confirmado"


class DiagnosticoPES(ModeloEspacio):
    consulta = models.OneToOneField(Consulta, on_delete=models.CASCADE, related_name="diagnostico")
    problema = models.TextField(blank=True, default="")
    etiologia = models.TextField(blank=True, default="")
    signos_sintomas = models.TextField(blank=True, default="")
    objetivo = models.TextField(blank=True, default="")
    metas = models.JSONField(default=list, blank=True)
    estado = models.CharField(
        max_length=12, choices=EstadoDiagnostico.choices, default=EstadoDiagnostico.BORRADOR
    )

    history = historial()

    class Meta:
        verbose_name_plural = "diagnósticos PES"


def _cantidad(digitos=8, decimales=1):
    return models.DecimalField(
        max_digits=digitos,
        decimal_places=decimales,
        null=True,
        blank=True,
        validators=[MinValueValidator(0)],
    )


class Requerimiento(ModeloEspacio):
    consulta = models.OneToOneField(
        Consulta, on_delete=models.CASCADE, related_name="requerimiento"
    )
    energia_kcal = _cantidad()
    proteinas_g = _cantidad()
    carbohidratos_g = _cantidad()
    grasas_g = _cantidad()
    agua_ml = _cantidad()
    origen = models.CharField(max_length=10, default="manual", editable=False)

    history = historial()


@copia_desde_anterior("requerimiento")
def copiar_requerimiento(anterior: Consulta, nueva: Consulta) -> None:
    origen = Requerimiento.objects.filter(consulta=anterior).first()
    if origen is None:
        return
    Requerimiento.objects.create(
        nutricionista=nueva.nutricionista,
        consulta=nueva,
        energia_kcal=origen.energia_kcal,
        proteinas_g=origen.proteinas_g,
        carbohidratos_g=origen.carbohidratos_g,
        grasas_g=origen.grasas_g,
        agua_ml=origen.agua_ml,
    )
