"""Carga de la base común real: TPCA 2023 (alimentos) y TAFERA 2016 (medidas caseras)."""

import csv
from io import StringIO
from pathlib import Path

import pytest
from django.core.management import CommandError, call_command

from nutricion.alimentos.models import Alimento, EquivalenciaMedida, MedidaCasera

DATOS = Path(__file__).resolve().parents[2] / "nutricion" / "alimentos" / "datos"
FUENTE = "TPCA 2023 (INS/CENAN, 11.ª ed.)"


def _filas(nombre):
    with open(DATOS / nombre, encoding="utf-8", newline="") as archivo:
        return list(csv.DictReader(archivo))


@pytest.fixture
def tpca(db):
    call_command(
        "importar_alimentos",
        str(DATOS / "tpca_2023_alimentos.csv"),
        fuente=FUENTE,
        stdout=StringIO(),
    )


def test_se_cargan_los_1125_alimentos_de_tpca_en_la_base_comun(tpca):
    comunes = Alimento.objects.filter(nutricionista=None, fuente=FUENTE)
    assert comunes.count() == 1125
    assert set(comunes.values_list("estado", flat=True)) == {"crudo", "cocido"}


def test_el_dato_de_la_fuente_se_guarda_tal_cual_y_lo_que_falta_queda_nulo(tpca):
    kiwicha = Alimento.objects.get(codigo_fuente="TPCA-A1")
    assert [float(x) for x in (kiwicha.energia_kcal, kiwicha.proteinas_g, kiwicha.grasas_g)] == [
        351,
        12.8,
        6.6,
    ]
    assert float(kiwicha.carbohidratos_g) == 59.8 and not kiwicha.carbohidratos_aproximados
    assert kiwicha.otros_nutrientes["calcio"] == {"valor": 236.0, "unidad": "mg"}
    assert "sodio" not in kiwicha.otros_nutrientes  # sin dato: no se inventa ni se pone cero
    langostino = Alimento.objects.get(codigo_fuente="TPCA-E14")
    assert langostino.carbohidratos_g is None and not langostino.carbohidratos_aproximados


def test_sin_carbohidratos_disponibles_se_usan_los_totales_y_se_avisa(tpca):
    arroz = Alimento.objects.get(codigo_fuente="TPCA-A2")
    assert float(arroz.carbohidratos_g) == 25.2 and arroz.carbohidratos_aproximados
    assert arroz.otros_nutrientes["carbohidratos_totales"]["valor"] == 25.2
    assert "carbohidratos_disponibles" not in arroz.otros_nutrientes
    esperados = sum(
        f["carbohidratos_aproximados"] == "1" for f in _filas("tpca_2023_alimentos.csv")
    )
    assert Alimento.objects.filter(carbohidratos_aproximados=True).count() == esperados == 485


def test_ningun_valor_es_cero_por_estar_vacio(tpca):
    por_csv = {f["codigo"]: f for f in _filas("tpca_2023_alimentos.csv")}
    for alimento in Alimento.objects.filter(nutricionista=None):
        celda = por_csv[alimento.codigo_fuente]["proteinas_g"]
        assert (alimento.proteinas_g is None) == (celda == "")


def test_cocido_y_factor_solo_donde_la_fuente_lo_respalda(tpca):
    arroz = Alimento.objects.get(codigo_fuente="TPCA-A3")
    assert arroz.estado == "crudo" and float(arroz.factor_correccion) == pytest.approx(
        1.961
    )  # 1 / 0,51
    quinua = Alimento.objects.get(codigo_fuente="TPCA-A53")
    assert quinua.estado == "cocido" and quinua.crudo_equivalente.codigo_fuente == "TPCA-A54"
    assert Alimento.objects.filter(factor_correccion__isnull=False).count() == 10


def test_importar_tpca_dos_veces_no_duplica(tpca):
    call_command(
        "importar_alimentos",
        str(DATOS / "tpca_2023_alimentos.csv"),
        fuente=FUENTE,
        stdout=StringIO(),
    )
    assert Alimento.objects.filter(nutricionista=None).count() == 1125


def test_importar_medidas_carga_gramos_de_tafera_y_es_idempotente(tpca):
    for _ in range(2):
        call_command("importar_medidas", stdout=StringIO())
    esperadas = _filas("tafera_2016_medidas.csv")
    assert EquivalenciaMedida.objects.count() == len(esperadas) == 150
    taza = EquivalenciaMedida.objects.get(
        alimento__codigo_fuente="TPCA-A3", medida__nombre="Taza de acero al ras"
    )
    assert float(taza.gramos) == pytest.approx(203.8)
    assert not MedidaCasera.objects.filter(nutricionista__isnull=False).exists()
    nombres = MedidaCasera.objects.values_list("nombre", flat=True)
    assert len(nombres) == len(set(nombres))


def test_las_medidas_dudosas_no_se_cargan_solas(tpca):
    call_command("importar_medidas", stdout=StringIO())
    # En TAFERA el nombre «Leche fresca de vaca» abarca filas de otros productos: la fila 7-6
    # (11 kcal en 8,6 g) es de otra leche y no coincide con la composición, así que no se carga.
    revision = {
        f["codigo_tafera"]: f for f in _filas("revision/tafera_2016_medidas_por_revisar.csv")
    }
    assert revision["7-6"]["motivo"] == "fila_no_coincide_con_la_composicion"
    cargadas = {f["codigo_tafera"] for f in _filas("tafera_2016_medidas.csv")}
    assert "7-12" in cargadas and "7-6" not in cargadas
    assert not cargadas & set(revision)
    sin_coincidencia = [f for f in revision.values() if f["motivo"] == "sin_coincidencia_en_tpca"]
    assert sin_coincidencia and all(not f["alimento_codigo"] for f in sin_coincidencia)


def test_importar_medidas_pide_importar_antes_los_alimentos(db, tmp_path):
    archivo = tmp_path / "m.csv"
    archivo.write_text("alimento_codigo,medida,gramos\nNO-EXISTE,Taza,100\n", encoding="utf-8")
    with pytest.raises(CommandError, match="importa primero"):
        call_command("importar_medidas", str(archivo))
    archivo.write_text("alimento_codigo,medida,gramos\nNO-EXISTE,Taza,0\n", encoding="utf-8")
    with pytest.raises(CommandError, match="mayores que cero"):
        call_command("importar_medidas", str(archivo))


def test_la_api_avisa_que_los_carbohidratos_son_aproximados(tpca, espacio_a):
    r = espacio_a.cliente.get("/api/v1/alimentos/", {"q": "Arroz pilado o pulido cocido"})
    arroz = next(f for f in r.data["results"] if f["codigo_fuente"] == "TPCA-A2")
    assert arroz["carbohidratos_aproximados"] is True
    r = espacio_a.cliente.patch(
        f"/api/v1/alimentos/{arroz['id']}/",
        {"version": arroz["version"], "carbohidratos_aproximados": False},
        format="json",
    )
    assert r.status_code == 403  # la base común es de solo lectura


def test_se_filtra_por_grupo_y_se_listan_los_grupos(tpca, espacio_a):
    r = espacio_a.cliente.get("/api/v1/alimentos/grupos/")
    grupos = {g["grupo"]: g["total"] for g in r.data}
    assert grupos["Cereales y derivados"] == 198 and grupos["Frutas y derivados"] == 170
    assert "" not in grupos
    r = espacio_a.cliente.get("/api/v1/alimentos/", {"grupo": "cereales y derivados"})
    assert r.data["count"] == 198
    assert {f["grupo"] for f in r.data["results"]} == {"Cereales y derivados"}


def test_los_grupos_no_cuentan_alimentos_de_otra_nutricionista(tpca, espacio_a, espacio_b):
    antes = {
        g["grupo"]: g["total"] for g in espacio_b.cliente.get("/api/v1/alimentos/grupos/").data
    }
    Alimento.objects.create(
        nutricionista=espacio_a.nutricionista, nombre="Mío", estado="crudo", grupo="Mi grupo"
    )
    despues = {
        g["grupo"]: g["total"] for g in espacio_b.cliente.get("/api/v1/alimentos/grupos/").data
    }
    assert despues == antes and "Mi grupo" not in despues


def test_el_alimento_trae_sus_medidas_y_otros_nutrientes(tpca, espacio_a):
    call_command("importar_medidas", stdout=StringIO())
    MedidaCasera.objects.create(nutricionista=espacio_a.nutricionista, nombre="Mi plato")
    r = espacio_a.cliente.get("/api/v1/alimentos/", {"q": "Arroz blanco corriente"})
    arroz = next(f for f in r.data["results"] if f["codigo_fuente"] == "TPCA-A3")
    assert {"medida": "Taza de acero al ras", "gramos": 203.8} in arroz["medidas"]
    assert len(arroz["medidas"]) == 19
    assert arroz["otros_nutrientes"]["hierro"]["unidad"] == "mg"
    assert arroz["fuente"] == FUENTE


def test_las_medidas_de_otra_persona_no_aparecen_en_el_alimento(tpca, espacio_a, espacio_b):
    alimento = Alimento.objects.get(codigo_fuente="TPCA-A3")
    medida = MedidaCasera.objects.create(nutricionista=espacio_a.nutricionista, nombre="Secreta")
    EquivalenciaMedida.objects.create(medida=medida, alimento=alimento, gramos=10)
    for cliente, esperado in ((espacio_a.cliente, True), (espacio_b.cliente, False)):
        r = cliente.get("/api/v1/alimentos/", {"q": "Arroz blanco corriente"})
        arroz = next(f for f in r.data["results"] if f["codigo_fuente"] == "TPCA-A3")
        assert any(m["medida"] == "Secreta" for m in arroz["medidas"]) is esperado


def test_la_lista_de_alimentos_no_hace_una_consulta_por_alimento(
    tpca, espacio_a, django_assert_max_num_queries
):
    call_command("importar_medidas", stdout=StringIO())
    with django_assert_max_num_queries(12):
        r = espacio_a.cliente.get("/api/v1/alimentos/", {"page_size": 100})
    assert len(r.data["results"]) == 100


def test_las_medidas_caseras_traen_el_nombre_de_cada_alimento(tpca, espacio_a):
    call_command("importar_medidas", stdout=StringIO())
    r = espacio_a.cliente.get("/api/v1/medidas-caseras/")
    taza = next(m for m in r.data if m["nombre"] == "Taza de acero al ras")
    arroz = next(
        e for e in taza["equivalencias"] if e["alimento_nombre"] == "Arroz blanco corriente"
    )
    assert arroz["gramos"] == 203.8 and arroz["alimento_estado"] == "crudo"
    nombres = [e["alimento_nombre"] for e in taza["equivalencias"]]
    assert nombres == sorted(nombres)
