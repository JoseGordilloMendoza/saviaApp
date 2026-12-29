"""Alimentos, medidas caseras y recetas (historia 4)."""

from io import StringIO

import pytest
from django.core.management import call_command

from nutricion.alimentos.models import Alimento, FactorPropio


def test_rendimiento_propio_no_modifica_la_base_comun_ni_otro_espacio(espacio_a, espacio_b):
    comun = espacio_a.alimento_comun
    url = f"/api/v1/alimentos/{comun.pk}/rendimiento-propio/"
    for valor in (0, -1, 101):
        respuesta = espacio_a.cliente.put(url, {"porcentaje_rendimiento": valor}, format="json")
        assert respuesta.status_code == 400
    respuesta = espacio_a.cliente.put(url, {"porcentaje_rendimiento": 85}, format="json")
    assert respuesta.status_code == 200
    comun.refresh_from_db()
    assert comun.porcentaje_rendimiento is None
    def fila(cliente):
        resultados = cliente.get("/api/v1/alimentos/", {"q": comun.nombre}).data["results"]
        return next(f for f in resultados if f["id"] == str(comun.pk))
    assert fila(espacio_a.cliente)["porcentaje_rendimiento_propio"] == 85
    assert fila(espacio_b.cliente)["porcentaje_rendimiento_propio"] is None
    assert espacio_b.cliente.delete(url).status_code == 204
    assert fila(espacio_a.cliente)["porcentaje_rendimiento_propio"] == 85
    assert espacio_b.cliente.put(
        f"/api/v1/alimentos/{espacio_a.alimento.pk}/rendimiento-propio/",
        {"porcentaje_rendimiento": 85}, format="json",
    ).status_code == 404
    assert espacio_a.cliente.delete(url).status_code == 204
    assert fila(espacio_a.cliente)["porcentaje_rendimiento_propio"] is None


def test_lista_compras_usa_rendimiento_propio_de_la_nutricionista(espacio_a, espacio_b):
    from types import SimpleNamespace

    from nutricion.alimentos.models import RendimientoPropio
    from nutricion.calculos.lista_compras import agrupar
    from nutricion.planes.servicios import lineas_de_compra, rendimientos_propios

    comun = espacio_a.alimento_comun
    RendimientoPropio.objects.create(
        nutricionista=espacio_a.nutricionista, alimento=comun, porcentaje_rendimiento=80
    )
    item = SimpleNamespace(tipo="alimento", alimento_id=comun.pk, alimento=comun, cantidad_g=80)
    def bruto(espacio):
        lineas = lineas_de_compra(item, 1, {}, rendimientos_propios(espacio.nutricionista))
        return agrupar(lineas)[0]["bruto"]["valor"]
    assert bruto(espacio_a) == 100
    assert bruto(espacio_b) is None


def test_busqueda_prioriza_prefijos_antes_de_paginar_y_respeta_filtros(espacio_a, espacio_b):
    for nombre in ("Bebida de arroz", "Arroz blanco", "Arroz integral"):
        Alimento.objects.create(
            nutricionista=None, nombre=nombre, estado="cocido", grupo="Cereales"
        )
    Alimento.objects.create(
        nutricionista=espacio_b.nutricionista,
        nombre="Arroz privado",
        estado="cocido",
        grupo="Cereales",
    )
    parametros = {
        "q": "ARROZ", "estado": "cocido", "grupo": "Cereales", "origen": "comun", "page_size": 2
    }
    primera = espacio_a.cliente.get("/api/v1/alimentos/", parametros)
    segunda = espacio_a.cliente.get("/api/v1/alimentos/", {**parametros, "page": 2})
    assert primera.status_code == segunda.status_code == 200
    assert [a["nombre"] for a in primera.data["results"]] == ["Arroz blanco", "Arroz integral"]
    assert [a["nombre"] for a in segunda.data["results"]] == ["Bebida de arroz"]


def test_un_alimento_comun_no_se_edita_ni_se_borra(espacio_a):
    url = f"/api/v1/alimentos/{espacio_a.alimento_comun.pk}/"
    assert (
        espacio_a.cliente.patch(url, {"version": 1, "grupo": "X"}, format="json").status_code == 403
    )
    assert espacio_a.cliente.delete(url).status_code == 403


def test_un_alimento_propio_no_aparece_para_otra_nutricionista(espacio_a, espacio_b):
    r = espacio_b.cliente.get("/api/v1/alimentos/", {"origen": "propio"})
    assert str(espacio_a.alimento.pk) not in {f["id"] for f in r.data["results"]}
    r = espacio_b.cliente.patch(
        f"/api/v1/alimentos/{espacio_a.alimento.pk}/", {"version": 1, "grupo": "X"}, format="json"
    )
    assert r.status_code == 404


def test_la_busqueda_ignora_acentos_y_mayusculas(espacio_a):
    Alimento.objects.create(nutricionista=None, nombre="Plátano de seda", estado="crudo")
    for texto in ("platano", "PLÁTANO", "Platano de"):
        r = espacio_a.cliente.get("/api/v1/alimentos/", {"q": texto})
        assert [f["nombre"] for f in r.data["results"]] == ["Plátano de seda"]


def test_filtros_de_estado_y_origen(espacio_a):
    Alimento.objects.create(nutricionista=None, nombre="Arroz", estado="cocido")
    r = espacio_a.cliente.get("/api/v1/alimentos/", {"estado": "cocido", "origen": "comun"})
    assert [f["nombre"] for f in r.data["results"]] == ["Arroz"]
    r = espacio_a.cliente.get("/api/v1/alimentos/", {"origen": "propio"})
    assert {f["origen"] for f in r.data["results"]} == {"propio"}


def test_alta_de_alimento_propio_con_validaciones(espacio_a):
    ok = espacio_a.cliente.post(
        "/api/v1/alimentos/",
        {
            "nombre": "Camote",
            "estado": "crudo",
            "porcentaje_rendimiento": 90,
            "factor_correccion": 1.1,
        },
        format="json",
    )
    assert ok.status_code == 201 and ok.data["origen"] == "propio"
    assert ok.data["proteinas_g"] is None  # sin dato: nulo, no cero
    for malo in (
        {"porcentaje_rendimiento": 0},
        {"porcentaje_rendimiento": 101},
        {"factor_correccion": 0},
    ):
        r = espacio_a.cliente.post(
            "/api/v1/alimentos/", {"nombre": "X", "estado": "crudo", **malo}, format="json"
        )
        assert r.status_code == 400


def test_factor_propio_solo_para_alimentos_comunes(espacio_a, espacio_b):
    url = f"/api/v1/alimentos/{espacio_a.alimento_comun.pk}/factor-propio/"
    assert espacio_a.cliente.put(url, {"factor_correccion": 1.3}, format="json").status_code == 200
    lista = espacio_a.cliente.get("/api/v1/alimentos/", {"origen": "comun"}).data["results"]
    fila = next(f for f in lista if f["id"] == str(espacio_a.alimento_comun.pk))
    assert fila["factor_correccion_propio"] == 1.3
    # prevalece solo en su espacio
    lista_b = espacio_b.cliente.get("/api/v1/alimentos/", {"origen": "comun"}).data["results"]
    fila_b = next(f for f in lista_b if f["id"] == str(espacio_a.alimento_comun.pk))
    assert fila_b["factor_correccion_propio"] is None
    propio = espacio_a.cliente.put(
        f"/api/v1/alimentos/{espacio_a.alimento.pk}/factor-propio/",
        {"factor_correccion": 1.3},
        format="json",
    )
    assert propio.status_code == 400
    assert espacio_a.cliente.delete(url).status_code == 204
    assert not FactorPropio.objects.exists()


def test_medidas_caseras_con_equivalencias(espacio_a):
    r = espacio_a.cliente.post(
        "/api/v1/medidas-caseras/",
        {
            "nombre": "Cucharada",
            "equivalencias": [{"alimento": str(espacio_a.alimento.pk), "gramos": 15}],
        },
        format="json",
    )
    assert r.status_code == 201 and r.data["equivalencias"][0]["gramos"] == 15.0
    repetida = espacio_a.cliente.post(
        "/api/v1/medidas-caseras/",
        {
            "nombre": "Taza",
            "equivalencias": [{"alimento": str(espacio_a.alimento.pk), "gramos": 1}] * 2,
        },
        format="json",
    )
    assert repetida.status_code == 400


def test_receta_calcula_nutrientes_total_y_por_porcion(espacio_a):
    a = Alimento.objects.create(
        nutricionista=None,
        nombre="Arroz",
        estado="crudo",
        energia_kcal=100,
        proteinas_g=10,
        carbohidratos_g=20,
        grasas_g=1,
        fibra_g=2,
    )
    r = espacio_a.cliente.post(
        "/api/v1/recetas/",
        {
            "nombre": "Arroz solo",
            "porciones": 2,
            "ingredientes": [{"alimento": str(a.pk), "cantidad_g": 200}],
        },
        format="json",
    )
    assert r.status_code == 201, r.data
    assert r.data["nutrientes"]["total"]["energia_kcal"]["valor"] == 200.0
    assert r.data["nutrientes"]["por_porcion"]["energia_kcal"]["valor"] == 100.0
    assert r.data["nutrientes"]["porcentaje_energia"]["carbohidratos_g"]["unidad"] == "%"


def test_receta_con_un_nutriente_no_disponible_no_suma_cero(espacio_a):
    a = Alimento.objects.create(
        nutricionista=None, nombre="Misterio", estado="crudo", energia_kcal=50
    )
    r = espacio_a.cliente.post(
        "/api/v1/recetas/",
        {"nombre": "R", "ingredientes": [{"alimento": str(a.pk), "cantidad_g": 100}]},
        format="json",
    )
    assert r.data["nutrientes"]["total"]["proteinas_g"] == {
        "valor": None,
        "motivo": "no_disponible",
    }


def test_receta_rechaza_alimento_de_otro_espacio(espacio_a, espacio_b):
    r = espacio_b.cliente.post(
        "/api/v1/recetas/",
        {
            "nombre": "R",
            "ingredientes": [{"alimento": str(espacio_a.alimento.pk), "cantidad_g": 10}],
        },
        format="json",
    )
    assert r.status_code == 400


def test_importar_alimentos_es_idempotente_y_deja_nulos(db):
    salida = StringIO()
    call_command("importar_alimentos", stdout=salida)
    primero = Alimento.objects.filter(nutricionista=None).count()
    call_command("importar_alimentos", stdout=salida)
    assert Alimento.objects.filter(nutricionista=None).count() == primero >= 20
    queso = Alimento.objects.get(codigo_fuente="D022")
    assert queso.fibra_g is None  # celda vacía → nulo
    cocido = Alimento.objects.get(codigo_fuente="D002")
    assert cocido.crudo_equivalente.codigo_fuente == "D001"


def test_importar_rechaza_numeros_invalidos(db, tmp_path):
    from django.core.management.base import CommandError

    archivo = tmp_path / "malo.csv"
    archivo.write_text(
        "codigo,nombre,estado,grupo,energia_kcal\nX1,Algo,crudo,G,abc\n", encoding="utf-8"
    )
    with pytest.raises(CommandError):
        call_command("importar_alimentos", str(archivo))
