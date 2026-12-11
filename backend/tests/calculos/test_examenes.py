from decimal import Decimal

import pytest

from nutricion.calculos.examenes import estado_valor, estados_curva


@pytest.mark.parametrize(
    "valor, esperado",
    [(69.9, "bajo"), (70, "normal"), (99, "normal"), (99.1, "alto"), (Decimal("85.5"), "normal")],
)
def test_estado_con_dos_limites(valor, esperado):
    assert estado_valor(valor, 70, 99) == esperado


def test_estado_con_un_solo_limite():
    assert estado_valor(8, None, 5) == "alto"
    assert estado_valor(3, None, 5) == "normal"
    assert estado_valor(3, 5, None) == "bajo"


def test_sin_valor_o_sin_referencia_no_hay_estado():
    assert estado_valor(None, 70, 99) is None
    assert estado_valor(90, None, None) is None


def test_estados_de_una_curva_por_minuto():
    estados = estados_curva({"0": 85, "30": 190, "60": 60}, 70, 140)
    assert estados == {"0": "normal", "30": "alto", "60": "bajo"}
