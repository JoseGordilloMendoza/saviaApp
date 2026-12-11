"""Suma de horas y factores de actividad (FR-021). Los factores son provisionales (P-03)."""

from decimal import Decimal

import pytest

from nutricion.calculos import actividad


def test_suma_horas_y_lo_que_falta():
    balance = actividad.balance_de_horas(
        [{"tipo": "Dormir", "horas": 8}, {"tipo": "Oficina", "horas": 14.5}]
    )
    assert balance["suma_horas"] == Decimal("22.5")
    assert balance["faltan_horas"] == Decimal("1.5")
    assert balance["sobran_horas"] == 0


def test_suma_de_25_horas_sobra_una():
    balance = actividad.balance_de_horas(
        [{"tipo": "A", "horas": 12.5}, {"tipo": "B", "horas": 12.5}]
    )
    assert balance["suma_horas"] == Decimal("25.0")
    assert balance["sobran_horas"] == Decimal("1.0")
    assert balance["faltan_horas"] == 0


def test_sin_actividades_faltan_las_24_horas():
    balance = actividad.balance_de_horas([])
    assert balance["suma_horas"] == 0
    assert balance["faltan_horas"] == 24


@pytest.mark.parametrize("horas", [0.5, 1, 7.5, 24])
def test_acepta_pasos_de_media_hora(horas):
    assert actividad.es_multiplo_de_media_hora(horas)


@pytest.mark.parametrize("horas", [0.25, 1.3, 7.75])
def test_rechaza_valores_que_no_son_multiplos_de_media_hora(horas):
    assert not actividad.es_multiplo_de_media_hora(horas)


def test_seis_niveles_con_descripcion():
    niveles = actividad.niveles()
    assert [n["nivel"] for n in niveles] == [
        "sedentario",
        "muy_poco_activo",
        "poco_activo",
        "moderadamente_activo",
        "activo",
        "muy_activo",
    ]
    assert "menos de 2 horas" in niveles[0]["descripcion"].lower()


def test_los_factores_crecen_con_el_nivel():
    factores = [n["factor_femenino"] for n in actividad.niveles()]
    assert factores == sorted(factores)


def test_factor_por_sexo_marca_que_es_provisional():
    dato = actividad.factor("sedentario", "femenino")
    assert dato["valor"] == Decimal("1.2")
    assert dato["provisional"] is True


@pytest.mark.parametrize(
    "nivel, sexo, motivo",
    [
        (None, "femenino", "falta_nivel"),
        ("", "masculino", "falta_nivel"),
        ("activo", None, "falta_sexo"),
        ("volando", "femenino", "nivel_desconocido"),
    ],
)
def test_factor_sin_datos_dice_que_falta(nivel, sexo, motivo):
    dato = actividad.factor(nivel, sexo)
    assert dato["valor"] is None and dato["motivo"] == motivo


def test_hay_una_tabla_de_mets_para_elegir():
    assert len(actividad.mets()) >= 10
