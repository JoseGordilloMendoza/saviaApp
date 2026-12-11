"""Lista de compras: suma por alimento y conversión a peso bruto (FR-040)."""

from decimal import Decimal

from nutricion.calculos import lista_compras as lc


def linea(nombre="Arroz", estado="crudo", neto=100, factor=None, rendimiento=None, clave="a"):
    return {
        "clave": clave,
        "nombre": nombre,
        "estado": estado,
        "neto_g": Decimal(neto),
        "factor": factor,
        "rendimiento": rendimiento,
    }


def test_suma_cantidades_del_mismo_alimento():
    filas = lc.agrupar([linea(neto=100), linea(neto=50)])
    assert len(filas) == 1
    assert filas[0]["cantidad"] == {"valor": 150.0, "unidad": "g"}


def test_cocido_pasa_a_crudo_dividiendo_entre_el_factor():
    filas = lc.agrupar([linea(estado="cocido", neto=250, factor=Decimal("2.5"))])
    assert filas[0]["cantidad"]["valor"] == 100.0
    assert filas[0]["estado"] == "crudo"


def test_cocido_y_crudo_del_mismo_alimento_se_agrupan():
    filas = lc.agrupar([linea(neto=100), linea(estado="cocido", neto=250, factor=Decimal("2.5"))])
    assert len(filas) == 1 and filas[0]["cantidad"]["valor"] == 200.0


def test_bruto_es_neto_por_cien_entre_rendimiento():
    filas = lc.agrupar([linea(neto=80, rendimiento=Decimal(80))])
    assert filas[0]["bruto"] == {"valor": 100.0, "unidad": "g"}


def test_rendimiento_de_cien_deja_el_peso_igual():
    assert lc.agrupar([linea(neto=80, rendimiento=Decimal(100))])[0]["bruto"]["valor"] == 80.0


def test_sin_rendimiento_no_inventa_el_bruto():
    fila = lc.agrupar([linea(neto=80)])[0]
    assert fila["bruto"] == {"valor": None, "motivo": "sin_rendimiento"}
    assert fila["aviso"] == "sin rendimiento"


def test_cocido_sin_factor_se_marca_y_no_se_suma_a_crudo():
    filas = lc.agrupar([linea(neto=100), linea(estado="cocido", neto=50, factor=None)])
    assert len(filas) == 2
    cocido = next(f for f in filas if f["estado"] == "cocido")
    assert cocido["aviso"] == "sin factor de conversión"
    assert cocido["bruto"]["valor"] is None


def test_factor_o_rendimiento_en_cero_se_tratan_como_ausentes():
    fila = lc.agrupar([linea(estado="cocido", neto=50, factor=Decimal(0))])[0]
    assert fila["aviso"] == "sin factor de conversión"
    assert lc.agrupar([linea(neto=50, rendimiento=Decimal(0))])[0]["bruto"]["valor"] is None
