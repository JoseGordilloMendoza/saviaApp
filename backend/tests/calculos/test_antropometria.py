"""Cálculos de mediciones básicas y porcentaje de grasa (FR-023)."""

from decimal import Decimal

from nutricion.calculos import antropometria as a
from nutricion.calculos import grasa as g


def test_imc_con_68_4_kg_y_158_5_cm_da_27_2():
    r = a.imc("68.4", "158.5")
    assert r["valor"] == Decimal("27.2") and r["unidad"] == "kg/m²"
    assert r["clasificacion"] == "Sobrepeso" and r["provisional"] is True


def test_clasificacion_del_imc_en_los_limites():
    assert a.clasificar_imc(Decimal("18.4")) == "Bajo peso"
    assert a.clasificar_imc(Decimal("18.5")) == "Normal"
    assert a.clasificar_imc(Decimal("24.9")) == "Normal"
    assert a.clasificar_imc(Decimal("25")) == "Sobrepeso"
    assert a.clasificar_imc(Decimal("30")) == "Obesidad grado I"
    assert a.clasificar_imc(Decimal("40")) == "Obesidad grado III"


def test_dato_faltante_devuelve_motivo_y_nunca_un_numero():
    assert a.imc(None, 160) == {"valor": None, "motivo": "falta_peso"}
    assert a.imc(60, None) == {"valor": None, "motivo": "falta_talla"}
    assert a.cintura_talla(None, 160)["motivo"] == "falta_cintura"
    assert a.cintura_cadera(80, None, "femenino")["motivo"] == "falta_cadera"


def test_diferencias_variacion_y_amplitud():
    assert a.diferencia_peso_usual("70.0", "72.5")["valor"] == Decimal("-2.5")
    assert a.variacion_peso("70.0", "75.0")["valor"] == Decimal("-5.0")
    assert a.amplitud("80.0", "65.5")["valor"] == Decimal("14.5")
    assert a.amplitud(None, "65.5")["motivo"] == "falta_peso_maximo"


def test_razones_de_cintura():
    assert a.cintura_talla(80, 160)["valor"] == Decimal("0.50")
    assert a.cintura_talla(80, 160)["riesgo"] == "aumentado"
    assert a.cintura_talla(70, 160)["riesgo"] == "sin riesgo"
    assert a.cintura_cadera(86, 100, "femenino")["riesgo"] == "aumentado"
    assert a.cintura_cadera(86, 100, "masculino")["riesgo"] == "sin riesgo"


def test_riesgo_por_cintura_segun_sexo():
    assert a.riesgo_por_cintura(79.9, "femenino")["riesgo"] == "bajo"
    assert a.riesgo_por_cintura(80, "femenino")["riesgo"] == "aumentado"
    assert a.riesgo_por_cintura(102, "masculino")["riesgo"] == "alto"
    assert a.riesgo_por_cintura(90, None)["motivo"] == "falta_sexo"


def test_complexion_de_grant():
    assert a.complexion(165, 14, "femenino")["complexion"] == "pequeña"
    assert a.complexion(165, 15.5, "femenino")["complexion"] == "mediana"
    assert a.complexion(180, 20, "masculino")["complexion"] == "grande"


def test_peso_ideal_por_imc_y_diferencia_con_el_actual():
    r = a.peso_ideal("imc", 160, "femenino", peso_actual=70)
    assert r["valor"] == Decimal("57.6") and r["diferencia_kg"] == Decimal("12.4")
    assert a.peso_ideal("frisancho", 160, "femenino")["motivo"] == "pendiente_definicion"
    assert a.peso_ideal("", 160, "femenino")["motivo"] == "elige_un_metodo"


def test_peso_ideal_por_grasa_ideal_pide_el_porcentaje():
    assert a.peso_ideal("grasa_ideal", 160, "femenino", peso_actual=70)["motivo"] == (
        "falta_porcentaje_grasa"
    )
    r = a.peso_ideal("grasa_ideal", 160, "femenino", 30, 70)
    assert r["valor"] == Decimal("65.3")


def test_rfm_en_hombre_y_mujer():
    assert g.rfm(170, 85, "masculino")["valor"] == Decimal("24.0")
    assert g.rfm(160, 80, "femenino")["valor"] == Decimal("36.0")
    assert g.rfm(160, None, "femenino")["motivo"] == "falta_cintura"
    assert g.rfm(160, 80, None)["motivo"] == "falta_sexo"


def test_escala_de_grasa_y_clasificacion_en_los_limites():
    assert g.clasificar(Decimal("13.9"), "femenino") == "Bajo"
    assert g.clasificar(Decimal("14"), "femenino") == "Atleta"
    assert g.clasificar(Decimal("30"), "masculino") == "Muy alto"
    assert g.clasificar(Decimal("20"), None) is None
    assert len(g.escala("femenino")) == 7 and len(g.escala("masculino")) == 7


def test_porcentaje_de_grasa_indica_que_el_indice_esta_pendiente():
    r = g.porcentaje_grasa(160, 80, "femenino")
    assert r["indice_antropometrico"]["motivo"] == "pendiente_definicion"
    assert r["promedio"]["valor"] == Decimal("36.0") and r["clasificacion"] == "Alto"
    assert r["provisional"] is True and len(r["escala"]) == 7
