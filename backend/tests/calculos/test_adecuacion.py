"""Semáforo de adecuación y pesos del plan (FR-036, FR-037, FR-040)."""

from decimal import Decimal
from types import SimpleNamespace

import pytest

from nutricion.calculos import adecuacion as a
from nutricion.calculos import pesos


@pytest.mark.parametrize(
    ("porcentaje", "esperado"),
    [
        (79.9, "gris"),
        (80, "amarillo"),
        (89.9, "amarillo"),
        (90, "verde"),
        (110, "verde"),
        (110.1, "rojo_suave"),
        (120, "rojo_suave"),
        (120.1, "rojo_intenso"),
    ],
)
def test_colores_con_limites_por_defecto(porcentaje, esperado):
    assert a.color(porcentaje) == esperado


def test_limites_propios_mueven_gris_y_rojo_intenso_pero_no_el_verde():
    assert a.color(70, 70, 130) == "amarillo"
    assert a.color(125, 70, 130) == "rojo_suave"
    assert a.color(90, 70, 130) == "verde"
    assert a.color(110, 70, 130) == "verde"


def test_limites_validos():
    assert a.limites_validos(80, 120) is None
    assert a.limites_validos(90, 120) is not None
    assert a.limites_validos(80, 110) is not None


def test_adecuacion_es_aporte_entre_requerimiento():
    r = a.adecuacion(1900, 2000)
    assert r == {"valor": 95.0, "unidad": "%", "color": "verde"}


def test_sin_requerimiento_no_inventa_adecuacion():
    assert a.adecuacion(1900, None) == {"valor": None, "motivo": "sin_requerimiento"}
    assert a.adecuacion(1900, 0)["valor"] is None
    assert a.adecuacion(None, 2000) == {"valor": None, "motivo": "no_disponible"}


def _alimento(estado, factor=None, crudo=None):
    return SimpleNamespace(pk=1, estado=estado, factor_correccion=factor, crudo_equivalente=crudo)


def test_peso_crudo_a_cocido_con_factor():
    r = pesos.pesos_de_item(_alimento("crudo", Decimal("2.5")), 100, {}, [("Taza", 80)])
    assert r["crudo"]["valor"] == 100.0
    assert r["cocido"]["valor"] == 250.0
    assert r["medida_casera"] == {"medida": "Taza", "cantidad": 1.25}


def test_peso_cocido_a_crudo_y_factor_propio_prevalece():
    r = pesos.pesos_de_item(_alimento("cocido", Decimal("2")), 100, {1: Decimal("4")}, [])
    assert r["crudo"]["valor"] == 25.0
    assert r["medida_casera"] == {"valor": None, "motivo": "sin_medida"}


def test_sin_factor_no_se_inventa_el_peso():
    r = pesos.pesos_de_item(_alimento("crudo"), 100, {}, [])
    assert r["cocido"] == {"valor": None, "motivo": "sin_factor"}


def test_peso_bruto_desde_rendimiento():
    assert pesos.peso_bruto(80, 80) == {"valor": 100.0, "unidad": "g"}
    assert pesos.peso_bruto(80, None)["valor"] is None
