"""Módulo 2.1 Mediciones básicas (FR-022). La talla, la muñeca y el diámetro humeral cambian
poco, así que se copian de la consulta anterior; los pesos y perímetros se miden cada vez."""

from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from consultas.models import Consulta
from consultas.servicios import copia_desde_anterior
from nucleo.historial import historial
from nucleo.modelos import ModeloEspacio


def _medida(minimo, maximo, digitos=5):
    return models.DecimalField(
        max_digits=digitos,
        decimal_places=1,
        null=True,
        blank=True,
        validators=[MinValueValidator(minimo), MaxValueValidator(maximo)],
    )


class MedicionBasica(ModeloEspacio):
    consulta = models.OneToOneField(Consulta, on_delete=models.CASCADE, related_name="medicion")
    talla_cm = _medida(30, 250)
    peso_actual = _medida(1, 400)
    peso_usual = _medida(1, 400)
    peso_minimo = _medida(1, 400)
    peso_maximo = _medida(1, 400)
    cintura = _medida(10, 400)
    cadera = _medida(10, 400)
    muneca = _medida(3, 60)
    diametro_humeral = _medida(1, 30, 4)
    metodo_peso_ideal = models.CharField(max_length=20, blank=True, default="")

    history = historial()

    class Meta:
        verbose_name_plural = "mediciones básicas"


# Rango habitual de cada medida: fuera de él se pide confirmar antes de guardar (FR-022).
RANGOS_HABITUALES = {
    "talla_cm": (100, 230),
    "peso_actual": (20, 300),
    "peso_usual": (20, 300),
    "peso_minimo": (20, 300),
    "peso_maximo": (20, 300),
    "cintura": (40, 200),
    "cadera": (50, 200),
    "muneca": (8, 30),
    "diametro_humeral": (4, 12),
}


@copia_desde_anterior("mediciones")
def copiar_mediciones(anterior: Consulta, nueva: Consulta) -> None:
    origen = MedicionBasica.objects.filter(consulta=anterior).first()
    if origen is None:
        return
    MedicionBasica.objects.create(
        nutricionista=nueva.nutricionista,
        consulta=nueva,
        talla_cm=origen.talla_cm,
        muneca=origen.muneca,
        diametro_humeral=origen.diametro_humeral,
    )
