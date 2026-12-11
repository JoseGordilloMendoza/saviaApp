"""Catálogo, referencias y resultados de exámenes (FR-019, FR-055)."""

import pytest

from consultas.modelos.examenes import ExamenCatalogo, ResultadoExamen

BASE = "/api/v1"


def _catalogo(espacio, clave):
    return ExamenCatalogo.objects.get(nutricionista=espacio.nutricionista, clave=clave)


def _registrar(espacio, examen, **datos):
    cuerpo = {"examen": str(examen.pk), "fecha": "2026-02-01", **datos}
    return espacio.cliente.post(
        f"{BASE}/pacientes/{espacio.paciente.pk}/resultados/", cuerpo, format="json"
    )


def test_la_referencia_del_paciente_prevalece_sobre_el_catalogo(espacio_a):
    examen = _catalogo(espacio_a, "glucosa_ayunas")
    url = f"{BASE}/pacientes/{espacio_a.paciente.pk}/examenes/{examen.pk}/referencia/"
    r = espacio_a.cliente.put(url, {"referencia_min": 60, "referencia_max": 110}, format="json")
    assert r.status_code == 200
    assert r.data["referencia_efectiva"] == {
        "referencia_min": 60.0,
        "referencia_max": 110.0,
        "propia": True,
    }
    r = _registrar(espacio_a, examen, valor=105)
    assert r.data["estado"] == "normal"  # con la del catálogo (70-99) sería alto
    assert float(r.data["referencia_max_usada"]) == 110.0


def test_quitar_la_referencia_propia_vuelve_a_la_del_catalogo(espacio_a):
    examen = _catalogo(espacio_a, "glucosa_ayunas")
    url = f"{BASE}/pacientes/{espacio_a.paciente.pk}/examenes/{examen.pk}/referencia/"
    espacio_a.cliente.put(url, {"referencia_min": 60, "referencia_max": 110}, format="json")
    assert espacio_a.cliente.delete(url).status_code == 204
    assert _registrar(espacio_a, examen, valor=105).data["estado"] == "alto"


def test_un_cambio_en_el_catalogo_se_usa_en_resultados_nuevos_y_no_reescribe_los_viejos(espacio_a):
    examen = _catalogo(espacio_a, "glucosa_ayunas")
    viejo = _registrar(espacio_a, examen, valor=105).data
    assert viejo["estado"] == "alto"
    url = f"{BASE}/examenes-catalogo/{examen.pk}/"
    r = espacio_a.cliente.patch(
        url, {"version": examen.version, "referencia_max": 120}, format="json"
    )
    assert r.status_code == 200 and r.data["referencia_provisional"] is False
    nuevo = _registrar(espacio_a, examen, valor=105).data
    assert nuevo["estado"] == "normal"
    lista = espacio_a.cliente.get(
        f"{BASE}/pacientes/{espacio_a.paciente.pk}/resultados/?examen={examen.pk}"
    ).data["results"]
    estados = {x["id"]: x["estado"] for x in lista}
    assert estados[viejo["id"]] == "alto"  # conserva la referencia usada al registrarse


def test_ocultar_un_examen_no_borra_sus_resultados(espacio_a):
    examen = espacio_a.examen
    antes = ResultadoExamen.objects.filter(examen=examen).count()
    r = espacio_a.cliente.patch(
        f"{BASE}/examenes-catalogo/{examen.pk}/",
        {"version": examen.version, "visible": False},
        format="json",
    )
    assert r.status_code == 200 and r.data["visible"] is False
    assert ResultadoExamen.objects.filter(examen=examen).count() == antes


def test_un_examen_agregado_no_aparece_en_otro_espacio(espacio_a, espacio_b):
    r = espacio_a.cliente.post(
        f"{BASE}/examenes-catalogo/",
        {
            "nombre": "Examen solo mío",
            "unidad": "u",
            "categoria": "otro",
            "tipo_resultado": "cualitativo",
        },
        format="json",
    )
    assert r.status_code == 201
    nombres_b = {e["nombre"] for e in espacio_b.cliente.get(f"{BASE}/examenes-catalogo/").data}
    assert "Examen solo mío" not in nombres_b


def test_no_se_repite_el_nombre_dentro_del_espacio(espacio_a):
    r = espacio_a.cliente.post(
        f"{BASE}/examenes-catalogo/",
        {"nombre": "glucosa en ayunas", "tipo_resultado": "numerico"},
        format="json",
    )
    assert r.status_code == 409 and r.data["codigo"] == "examen_repetido"


def test_cada_espacio_nuevo_recibe_los_20_examenes_estandar(espacio_a):
    catalogo = ExamenCatalogo.objects.filter(nutricionista=espacio_a.nutricionista)
    assert catalogo.count() == 20
    assert catalogo.filter(categoria="imagen").count() == 1
    assert catalogo.filter(tipo_resultado="curva").count() == 2
    assert catalogo.filter(categoria="otro", clave="heces").exists()
    assert catalogo.filter(clave="orina").exists()  # provisional en los estándar (P-07)


def test_las_referencias_del_archivo_estandar_quedan_marcadas_como_provisionales(espacio_a):
    glucosa = _catalogo(espacio_a, "glucosa_ayunas")
    assert glucosa.referencia_provisional is True
    assert _catalogo(espacio_a, "hemograma").referencia_provisional is False  # sin referencia


def test_resultado_segun_el_tipo_del_examen(espacio_a):
    glucosa = _catalogo(espacio_a, "glucosa_ayunas")
    assert _registrar(espacio_a, glucosa).status_code == 400  # falta el valor
    assert _registrar(espacio_a, glucosa, valor_texto="x", valor=3).status_code == 400
    curva = _catalogo(espacio_a, "curva_glucosa")
    r = _registrar(
        espacio_a, curva, valores_curva={"0": 85, "30": 150, "60": 130, "120": 110, "190": 90}
    )
    assert r.status_code == 201
    assert r.data["valores_curva"]["30"] == 150.0
    assert _registrar(espacio_a, curva, valores_curva={"15": 90}).status_code == 400
    assert _registrar(espacio_a, curva, valores_curva={}).status_code == 400
    heces = _catalogo(espacio_a, "heces")
    assert _registrar(espacio_a, heces).status_code == 400
    assert _registrar(espacio_a, heces, valor_texto="Tipo 4").status_code == 201


def test_no_acepta_fecha_futura(espacio_a):
    r = _registrar(espacio_a, espacio_a.examen, valor=90, fecha="2999-01-01")
    assert r.status_code == 400 and "fecha" in r.data["campos"]


def test_el_estado_de_una_curva_se_calcula_por_minuto(espacio_a):
    curva = _catalogo(espacio_a, "curva_glucosa")
    espacio_a.cliente.patch(
        f"{BASE}/examenes-catalogo/{curva.pk}/",
        {"version": curva.version, "referencia_min": 70, "referencia_max": 140},
        format="json",
    )
    r = _registrar(espacio_a, curva, valores_curva={"0": 85, "60": 190})
    assert r.data["estados_curva"] == {"0": "normal", "60": "alto"}


def test_registrar_un_resultado_muestra_el_examen_para_el_paciente(espacio_a):
    glucosa = _catalogo(espacio_a, "hba1c")
    url = f"{BASE}/pacientes/{espacio_a.paciente.pk}/examenes/"
    assert glucosa.pk not in {e["id"] for e in espacio_a.cliente.get(url).data}
    _registrar(espacio_a, glucosa, valor=5.2)
    assert str(glucosa.pk) in {e["id"] for e in espacio_a.cliente.get(url).data}


def test_elegir_examenes_del_paciente(espacio_a, espacio_b):
    url = f"{BASE}/pacientes/{espacio_a.paciente.pk}/examenes/"
    a, b = _catalogo(espacio_a, "urea"), _catalogo(espacio_a, "creatinina")
    r = espacio_a.cliente.put(url, {"examenes": [str(a.pk), str(b.pk)]}, format="json")
    assert {e["clave"] for e in r.data} == {"urea", "creatinina"}
    r = espacio_a.cliente.put(url, {"examenes": [str(a.pk)]}, format="json")
    assert {e["clave"] for e in r.data} == {"urea"}
    ajeno = ExamenCatalogo.objects.filter(nutricionista=espacio_b.nutricionista).first()
    r = espacio_a.cliente.put(url, {"examenes": [str(ajeno.pk)]}, format="json")
    assert r.status_code == 404


def test_un_resultado_no_puede_usar_un_examen_de_otro_espacio(espacio_a, espacio_b):
    ajeno = ExamenCatalogo.objects.filter(nutricionista=espacio_b.nutricionista).first()
    assert _registrar(espacio_a, ajeno, valor=1).status_code == 400


def test_la_serie_se_filtra_por_examen_y_va_ordenada_por_fecha(espacio_a):
    glucosa = _catalogo(espacio_a, "glucosa_ayunas")
    _registrar(espacio_a, glucosa, valor=100, fecha="2026-03-01")
    _registrar(espacio_a, glucosa, valor=90, fecha="2026-01-01")
    _registrar(espacio_a, _catalogo(espacio_a, "urea"), valor=30)
    r = espacio_a.cliente.get(
        f"{BASE}/pacientes/{espacio_a.paciente.pk}/resultados/?examen={glucosa.pk}&page_size=100"
    )
    fechas = [x["fecha"] for x in r.data["results"]]
    assert fechas == sorted(fechas) and len(fechas) == 3


def test_subir_archivo_del_resultado(espacio_a, almacenamiento_falso):
    from django.core.files.uploadedfile import SimpleUploadedFile

    url = f"{BASE}/pacientes/{espacio_a.paciente.pk}/resultados/{espacio_a.resultado.pk}/archivo/"
    pdf = SimpleUploadedFile("examen.pdf", b"%PDF-1.4 x", "application/pdf")
    r = espacio_a.cliente.post(url, {"archivo": pdf}, format="multipart")
    assert r.status_code == 200 and r.data["archivo_url"].startswith("https://firmada.test/")
    malo = SimpleUploadedFile("virus.exe", b"MZ", "application/x-msdownload")
    assert espacio_a.cliente.post(url, {"archivo": malo}, format="multipart").status_code == 400
    assert espacio_a.cliente.post(url, {}, format="multipart").status_code == 400


@pytest.mark.parametrize("minimo, maximo", [(10, 5)])
def test_referencia_con_minimo_mayor_al_maximo_es_400(minimo, maximo, espacio_a):
    url = f"{BASE}/pacientes/{espacio_a.paciente.pk}/examenes/{espacio_a.examen.pk}/referencia/"
    r = espacio_a.cliente.put(
        url, {"referencia_min": minimo, "referencia_max": maximo}, format="json"
    )
    assert r.status_code == 400
