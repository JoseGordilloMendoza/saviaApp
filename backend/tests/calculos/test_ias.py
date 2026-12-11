"""IAS: redondeo, categorías y estado pendiente mientras P-02 no esté definido."""

import pytest

from nutricion.calculos import ias

REGLAS = {
    "definido": True,
    "puntos_por_frecuencia": {"diario": 10, "semanal": 5, "nunca": 0},
    "filas_ias": ["frutas", "verduras"],
    "puntaje_maximo": 20,
    "categorias": [
        {"desde": 0, "nombre": "Poco saludable"},
        {"desde": 51, "nombre": "Necesita cambios"},
        {"desde": 80, "nombre": "Saludable"},
    ],
}


def test_redondeo_hacia_arriba_en_la_mitad():
    assert ias.redondear("50.5") == 51
    assert ias.redondear("79.5") == 80
    assert ias.redondear("50.4") == 50


def test_categorias_en_los_limites():
    cats = REGLAS["categorias"]
    assert ias.categoria(50, cats) == "Poco saludable"
    assert ias.categoria(51, cats) == "Necesita cambios"
    assert ias.categoria(79, cats) == "Necesita cambios"
    assert ias.categoria(80, cats) == "Saludable"


def test_sin_reglas_definidas_es_pendiente_y_no_inventa_un_puntaje():
    r = ias.calcular({"frutas": "diario"})
    assert r["valor"] is None and r["motivo"] == "pendiente_definicion"


def test_con_reglas_el_puntaje_es_suma_entre_maximo():
    r = ias.calcular({"frutas": "diario", "verduras": "semanal"}, REGLAS)
    assert r == {"valor": 75, "unidad": "puntos", "categoria": "Necesita cambios"}


def test_falta_una_fila_no_da_puntaje():
    r = ias.calcular({"frutas": "diario"}, REGLAS)
    assert r["valor"] is None and r["filas"] == ["verduras"]


@pytest.mark.parametrize("respuestas", [{"frutas": "nunca", "verduras": "nunca"}])
def test_todo_nunca_da_cero(respuestas):
    assert ias.calcular(respuestas, REGLAS)["valor"] == 0
