"""Módulo 2.1 Mediciones básicas (historia 3)."""

from consultas import serializadores_mediciones as s
from consultas.modelos.mediciones import MedicionBasica

from .base import ModuloDeConsultaVista


class MedicionesVista(ModuloDeConsultaVista):
    """`GET, PATCH consultas/{id}/mediciones/`: medidas y cálculos (solo adultos)."""

    modelo = MedicionBasica
    serializer_class = s.MedicionBasicaSerializer
