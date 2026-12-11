"""Nutrientes por cantidad, de una receta y porcentaje de energía (FR-038, FR-039)."""

from decimal import Decimal
from types import SimpleNamespace

from nutricion.calculos import nutrientes as n


def alimento(**valores):
    base = dict(
        energia_kcal=None, proteinas_g=None, carbohidratos_g=None, grasas_g=None, fibra_g=None
    )
    return SimpleNamespace(**{**base, **valores})


ARROZ = alimento(
    energia_kcal=130, proteinas_g="2.7", carbohidratos_g=28, grasas_g="0.3", fibra_g="0.4"
)


def test_nutrientes_son_cantidad_por_valor_cada_100_g():
    r = n.por_cantidad(ARROZ, 150)
    assert r["energia_kcal"] == Decimal("195") and r["proteinas_g"] == Decimal("4.05")


def test_suma_de_una_receta():
    total = n.sumar([n.por_cantidad(ARROZ, 100), n.por_cantidad(ARROZ, 50)])
    assert total["energia_kcal"] == Decimal("195")


def test_un_nutriente_nulo_deja_el_total_como_no_disponible_y_no_suma_cero():
    sin_fibra = alimento(energia_kcal=100, proteinas_g=1, carbohidratos_g=1, grasas_g=1)
    total = n.sumar([n.por_cantidad(ARROZ, 100), n.por_cantidad(sin_fibra, 100)])
    assert total["fibra_g"] is None and total["energia_kcal"] == Decimal("230")
    salida = n.a_respuesta(total)
    assert salida["fibra_g"] == {"valor": None, "motivo": "no_disponible"}


def test_porcentaje_de_energia_por_macronutriente_con_atwater():
    r = n.porcentaje_energia(
        {"proteinas_g": Decimal(10), "carbohidratos_g": Decimal(50), "grasas_g": Decimal(10)}
    )
    # 40 + 200 + 90 = 330 kcal
    assert round(r["proteinas_g"], 1) == Decimal("12.1")
    assert round(r["carbohidratos_g"], 1) == Decimal("60.6")
    assert round(sum(r.values()), 6) == Decimal(100)


def test_porcentaje_de_energia_sin_un_macronutriente_es_no_disponible():
    r = n.porcentaje_energia(
        {"proteinas_g": None, "carbohidratos_g": Decimal(1), "grasas_g": Decimal(1)}
    )
    assert all(v is None for v in r.values())


def test_division_por_porciones():
    total = n.sumar([n.por_cantidad(ARROZ, 200)])
    assert n.dividir(total, 2)["energia_kcal"] == Decimal("130")
