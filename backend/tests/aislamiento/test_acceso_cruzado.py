"""Acceso cruzado entre espacios (constitución I, SC-002): 100 % de los intentos se rechaza."""

import re
from io import BytesIO

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.urls import URLPattern, URLResolver, get_resolver

from tests.conftest import cliente_de

from ..conftest import agregar_planes
from .endpoints import ENDPOINTS


@pytest.fixture
def espacio_a(espacio_a):
    return agregar_planes(espacio_a)


@pytest.fixture
def espacio_b(espacio_b):
    return agregar_planes(espacio_b)


PRUEBAS = [(e, m) for e in ENDPOINTS for m in e.metodos if e.alcance == "nutricionista"]
IDS = [f"{m} {e.plantilla}" for e, m in PRUEBAS]


def _url(endpoint, espacio):
    return "/api/v1/" + endpoint.plantilla.format(
        paciente=espacio.paciente.pk,
        consulta=espacio.consulta.pk,
        etiqueta=espacio.etiqueta.pk,
        medicamento=espacio.medicamento.pk,
        suplemento=espacio.suplemento.pk,
        examen=espacio.examen.pk,
        resultado=espacio.resultado.pk,
        alimento=espacio.alimento.pk,
        alimento_comun=espacio.alimento_comun.pk,
        receta=espacio.receta.pk,
        medida=espacio.medida.pk,
        plan=espacio.plan.pk,
        plan_publicado=espacio.plan_publicado.pk,
        comida=espacio.comida.pk,
        item=espacio.item.pk,
        cita=espacio.cita.pk,
        item_recordatorio=espacio.item_recordatorio.pk,
    )


def _llamar(cliente, metodo, url, endpoint, espacio):
    if endpoint.multipart:
        if endpoint.imagen:
            from PIL import Image

            imagen = BytesIO()
            Image.new("RGB", (2, 2)).save(imagen, format="PNG")
            archivo = SimpleUploadedFile("foto.png", imagen.getvalue(), "image/png")
        else:
            archivo = SimpleUploadedFile("examen.pdf", b"%PDF-1.4 prueba", "application/pdf")
        return getattr(cliente, metodo.lower())(url, {"archivo": archivo}, format="multipart")
    cuerpo = endpoint.cuerpo(espacio) if callable(endpoint.cuerpo) else endpoint.cuerpo
    cuerpo = cuerpo if metodo in ("POST", "PATCH", "PUT") else None
    return (
        getattr(cliente, metodo.lower())(url, cuerpo, format="json")
        if cuerpo is not None
        else getattr(cliente, metodo.lower())(url)
    )


@pytest.mark.parametrize("endpoint, metodo", PRUEBAS, ids=IDS)
def test_otro_espacio_recibe_404(endpoint, metodo, espacio_a, espacio_b):
    """La nutricionista B pide un recurso de la A: no existe para ella."""
    if endpoint.coleccion:
        pytest.skip("Sin id: lo cubre test_las_colecciones_solo_listan_lo_propio")
    if endpoint.recurso_comun:
        pytest.skip("Recurso común a todos los espacios: solo se guarda lo propio")
    r = _llamar(espacio_b.cliente, metodo, _url(endpoint, espacio_a), endpoint, espacio_a)
    assert r.status_code == 404, f"{metodo} {endpoint.plantilla} dejó pasar a otro espacio"
    assert r.data["codigo"] == "no_encontrado"


@pytest.mark.parametrize("endpoint, metodo", PRUEBAS, ids=IDS)
def test_el_propio_espacio_si_accede(endpoint, metodo, espacio_a):
    """Control: el mismo endpoint funciona para su dueña (evita pruebas que pasan por error)."""
    r = _llamar(espacio_a.cliente, metodo, _url(endpoint, espacio_a), endpoint, espacio_a)
    assert r.status_code in (200, 201, 204), (metodo, endpoint.plantilla, r.status_code, r.data)


@pytest.mark.parametrize("endpoint, metodo", PRUEBAS, ids=IDS)
def test_administrador_recibe_403(endpoint, metodo, espacio_a, administrador):
    r = _llamar(cliente_de(administrador), metodo, _url(endpoint, espacio_a), endpoint, espacio_a)
    assert r.status_code == 403
    assert r.data["codigo"] == "sin_permiso"


@pytest.mark.parametrize("endpoint, metodo", PRUEBAS, ids=IDS)
def test_paciente_y_tutor_no_entran_al_portal(endpoint, metodo, espacio_a, tutor):
    r = _llamar(
        cliente_de(tutor.usuario_app), metodo, _url(endpoint, espacio_a), endpoint, espacio_a
    )
    assert r.status_code == 403


@pytest.mark.parametrize("endpoint, metodo", PRUEBAS, ids=IDS)
def test_sin_sesion_recibe_401(endpoint, metodo, espacio_a, cliente_anonimo):
    r = _llamar(cliente_anonimo, metodo, _url(endpoint, espacio_a), endpoint, espacio_a)
    assert r.status_code == 401


COLECCIONES = [e for e in ENDPOINTS if e.coleccion and "GET" in e.metodos]


@pytest.mark.parametrize("endpoint", COLECCIONES, ids=[e.plantilla for e in COLECCIONES])
def test_las_colecciones_solo_listan_lo_propio(endpoint, espacio_a, espacio_b):
    """El listado de B nunca incluye filas de A."""
    ids_de_a = {
        str(f["id"]) for f in _filas(espacio_a.cliente.get("/api/v1/" + endpoint.plantilla))
    }
    ids_de_b = {
        str(f["id"]) for f in _filas(espacio_b.cliente.get("/api/v1/" + endpoint.plantilla))
    }
    assert ids_de_a, "El control no sirve si el espacio A no tiene filas"
    if endpoint.compartida:
        # hay filas comunes a todos; lo propio de A (su condición agregada) no debe llegar a B
        propio = str(getattr(espacio_a, endpoint.propio).pk)
        assert propio in ids_de_a
        assert propio not in ids_de_b
        return
    assert not (ids_de_a & ids_de_b)


def _filas(respuesta):
    assert respuesta.status_code == 200
    datos = respuesta.data
    return datos["results"] if isinstance(datos, dict) and "results" in datos else datos


def _plantillas_de_la_api():
    """Rutas reales bajo /api/v1/ (sin `auth/`), con el mismo formato del registro."""
    encontradas = set()

    def recorrer(patrones, prefijo):
        for patron in patrones:
            ruta = prefijo + str(patron.pattern)
            if isinstance(patron, URLResolver):
                recorrer(patron.url_patterns, ruta)
            elif isinstance(patron, URLPattern):
                encontradas.add(ruta)

    recorrer(get_resolver().url_patterns, "")
    privadas = set()
    for ruta in encontradas:
        if not ruta.startswith("api/v1/") or ruta.startswith("api/v1/auth/"):
            continue
        privadas.add(re.sub(r"<[^>]+>", "{}", ruta[len("api/v1/") :]))
    return privadas


def test_todo_endpoint_privado_esta_registrado():
    registradas = {re.sub(r"\{[^}]+\}", "{}", e.plantilla) for e in ENDPOINTS}
    faltan = _plantillas_de_la_api() - registradas
    assert not faltan, (
        f"Registra estos endpoints en tests/aislamiento/endpoints.py: {sorted(faltan)}"
    )
    sobran = registradas - _plantillas_de_la_api()
    assert not sobran, f"Endpoints registrados que ya no existen: {sorted(sobran)}"


def test_paciente_de_otro_espacio_en_lista_de_consultas_es_404_no_lista_vacia(espacio_a, espacio_b):
    r = espacio_b.cliente.get(f"/api/v1/pacientes/{espacio_a.paciente.pk}/consultas/")
    assert r.status_code == 404
