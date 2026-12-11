"""Antecedentes dietéticos, recordatorio de 24 horas y frecuencia de consumo (historia 7)."""

from consultas import serializadores_dietetica as s
from consultas.modelos.antecedentes_dieteticos import AntecedentesDieteticos
from consultas.modelos.frecuencia import FrecuenciaConsumo
from consultas.modelos.recordatorio import ItemRecordatorio, Recordatorio24h

from .base import ItemDeConsultaVista, ItemsDeConsultaVista, ModuloDeConsultaVista


class AntecedentesDieteticosVista(ModuloDeConsultaVista):
    """`GET, PATCH consultas/{id}/antecedentes-dieteticos/`"""

    modelo = AntecedentesDieteticos
    serializer_class = s.AntecedentesDieteticosSerializer


class RecordatorioVista(ModuloDeConsultaVista):
    """`GET, PATCH consultas/{id}/recordatorio/`: incluye ítems, totales y porcentajes."""

    modelo = Recordatorio24h
    serializer_class = s.RecordatorioSerializer


class ItemsRecordatorioVista(ItemsDeConsultaVista):
    """`GET, POST consultas/{id}/recordatorio/items/`"""

    modelo = ItemRecordatorio
    serializer_class = s.ItemRecordatorioSerializer


class ItemRecordatorioDetalleVista(ItemDeConsultaVista):
    """`PATCH, DELETE consultas/{id}/recordatorio/items/{item}/`"""

    modelo = ItemRecordatorio
    serializer_class = s.ItemRecordatorioSerializer


class FrecuenciaConsumoVista(ModuloDeConsultaVista):
    """`GET, PATCH consultas/{id}/frecuencia-consumo/`: incluye el IAS (pendiente hasta P-02)."""

    modelo = FrecuenciaConsumo
    serializer_class = s.FrecuenciaConsumoSerializer
