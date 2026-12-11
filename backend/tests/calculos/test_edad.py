from datetime import date

import pytest

from nutricion.calculos.edad import (
    GrupoEtario,
    edad_en_anios_y_meses,
    grupo_etario,
    meses_cumplidos,
)

NAC = date(2020, 1, 15)


@pytest.mark.parametrize(
    "fecha, esperado",
    [
        (date(2020, 1, 15), (0, 0)),
        (date(2020, 2, 14), (0, 0)),
        (date(2020, 2, 15), (0, 1)),
        (date(2020, 12, 14), (0, 10)),
        (date(2021, 1, 14), (0, 11)),
        (date(2021, 1, 15), (1, 0)),
        (date(2024, 12, 14), (4, 10)),
        (date(2024, 12, 15), (4, 11)),
        (date(2025, 1, 14), (4, 11)),
        (date(2025, 1, 15), (5, 0)),
    ],
)
def test_edad_en_anios_y_meses(fecha, esperado):
    assert edad_en_anios_y_meses(NAC, fecha) == esperado


def test_nacido_el_31_cumple_el_mes_a_fin_de_mes():
    assert meses_cumplidos(date(2024, 1, 31), date(2024, 2, 29)) == 1
    assert meses_cumplidos(date(2024, 1, 31), date(2024, 2, 28)) == 0


def test_nacido_el_29_de_febrero_cumple_anio_el_28_en_anio_no_bisiesto():
    assert edad_en_anios_y_meses(date(2020, 2, 29), date(2021, 2, 28)) == (1, 0)
    assert edad_en_anios_y_meses(date(2020, 2, 29), date(2021, 2, 27)) == (0, 11)


def test_fecha_anterior_al_nacimiento_es_error():
    with pytest.raises(ValueError):
        edad_en_anios_y_meses(NAC, date(2019, 12, 31))


def _grupo(anios, meses=0, dias=0, **kwargs):
    """Grupo de alguien que, en 2030-06-15, tiene exactamente esa edad (meses completos)."""
    hoy = date(2030, 6, 15)
    total = anios * 12 + meses
    indice = hoy.year * 12 + (hoy.month - 1) - total
    nac = date(indice // 12, indice % 12 + 1, 15)
    return grupo_etario(nac, hoy, **kwargs)


@pytest.mark.parametrize(
    "anios, meses, esperado",
    [
        (0, 0, GrupoEtario.BEBE_MENOR),
        (0, 11, GrupoEtario.BEBE_MENOR),
        (1, 0, GrupoEtario.BEBE_MAYOR),
        (2, 11, GrupoEtario.BEBE_MAYOR),
        (3, 0, GrupoEtario.INFANTE),
        (4, 9, GrupoEtario.INFANTE),
        # P-01: infante llega a menos de 5 años y niño empieza a los 5
        (4, 10, GrupoEtario.INFANTE),
        (4, 11, GrupoEtario.INFANTE),
        (5, 0, GrupoEtario.NINO),
        (11, 11, GrupoEtario.NINO),
        (12, 0, GrupoEtario.ADOLESCENTE),
        (17, 11, GrupoEtario.ADOLESCENTE),
        (18, 0, GrupoEtario.ADULTO),
        (59, 11, GrupoEtario.ADULTO),
        (60, 0, GrupoEtario.ADULTO_MAYOR),
        (95, 3, GrupoEtario.ADULTO_MAYOR),
    ],
)
def test_limites_de_cada_grupo(anios, meses, esperado):
    assert _grupo(anios, meses) == esperado


def test_gestante_o_lactancia_tienen_su_propio_grupo():
    assert _grupo(30, gestante=True) == GrupoEtario.GESTANTE_LACTANTE
    assert _grupo(30, lactancia=True) == GrupoEtario.GESTANTE_LACTANTE
    assert _grupo(30) == GrupoEtario.ADULTO


def test_el_grupo_depende_de_la_fecha_de_la_consulta():
    nac = date(2012, 7, 1)
    assert grupo_etario(nac, date(2024, 6, 30)) == GrupoEtario.NINO
    assert grupo_etario(nac, date(2024, 7, 1)) == GrupoEtario.ADOLESCENTE
