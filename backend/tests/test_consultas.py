from datetime import date

import pytest

from consultas import servicios
from consultas.models import Consulta
from tests.factories import ConsultaFactory, PacienteFactory


def url_lista(paciente):
    return f"/api/v1/pacientes/{paciente.pk}/consultas/"


def test_la_primera_consulta_es_la_1_y_las_siguientes_siguen(espacio_a):
    # el espacio ya trae la consulta 1
    assert espacio_a.consulta.numero == 1
    r = espacio_a.cliente.post(url_lista(espacio_a.paciente), {}, format="json")
    assert r.status_code == 201 and r.data["numero"] == 2
    assert r.data["estado"] == "abierta" and r.data["fin"] is None
    lista = espacio_a.cliente.get(url_lista(espacio_a.paciente))
    assert [c["numero"] for c in lista.data["results"]] == [2, 1]


def test_la_numeracion_es_por_paciente(espacio_a):
    otro = PacienteFactory(nutricionista=espacio_a.nutricionista)
    assert ConsultaFactory(paciente=otro).numero == 1


def test_guarda_el_grupo_de_la_fecha_de_la_consulta(db):
    paciente = PacienteFactory(fecha_nacimiento=date(2020, 1, 15))
    c = servicios.crear_consulta(paciente=paciente, fecha=date(2024, 12, 20))
    assert c.grupo_etario == "infante"  # 4 años 11 meses
    c2 = servicios.crear_consulta(paciente=paciente, fecha=date(2025, 1, 15))
    assert c2.grupo_etario == "nino"
    c.refresh_from_db()
    assert c.grupo_etario == "infante"  # la anterior conserva el suyo


def test_gestante_queda_en_su_grupo(db):
    paciente = PacienteFactory(gestante=True)
    assert servicios.crear_consulta(paciente=paciente).grupo_etario == "gestante_lactante"


def test_fecha_anterior_al_nacimiento_se_rechaza(espacio_a):
    r = espacio_a.cliente.post(
        url_lista(espacio_a.paciente), {"fecha": "1980-01-01"}, format="json"
    )
    assert r.status_code == 400 and "fecha" in r.data["campos"]


def test_corregir_la_fecha_recalcula_el_grupo(db):
    from tests.conftest import cliente_de

    paciente = PacienteFactory(fecha_nacimiento=date(2020, 1, 15))
    c = servicios.crear_consulta(paciente=paciente, fecha=date(2024, 12, 20))
    cliente = cliente_de(paciente.nutricionista.usuario)
    r = cliente.patch(
        f"/api/v1/consultas/{c.pk}/", {"version": c.version, "fecha": "2025-02-01"}, format="json"
    )
    assert r.status_code == 200 and r.data["grupo_etario"] == "nino"
    assert r.data["version"] > c.version


def test_terminar_marca_fin_y_estado_y_sigue_editable(espacio_a):
    c = espacio_a.consulta
    r = espacio_a.cliente.post(f"/api/v1/consultas/{c.pk}/terminar/")
    assert r.status_code == 200 and r.data["estado"] == "terminada"
    assert r.data["fin"] is not None and r.data["duracion_segundos"] >= 0
    c.refresh_from_db()
    r2 = espacio_a.cliente.patch(
        f"/api/v1/consultas/{c.pk}/", {"version": c.version, "fecha": "2026-01-10"}, format="json"
    )
    assert r2.status_code == 200 and r2.data["estado"] == "terminada"


def test_terminar_dos_veces_da_409(espacio_a):
    c = espacio_a.consulta
    espacio_a.cliente.post(f"/api/v1/consultas/{c.pk}/terminar/")
    r = espacio_a.cliente.post(f"/api/v1/consultas/{c.pk}/terminar/")
    assert r.status_code == 409 and r.data["codigo"] == "consulta_terminada"


def test_patch_sin_version_da_400(espacio_a):
    r = espacio_a.cliente.patch(
        f"/api/v1/consultas/{espacio_a.consulta.pk}/", {"fecha": "2026-01-10"}, format="json"
    )
    assert r.status_code == 400 and "version" in r.data["campos"]


def test_patch_con_version_vieja_da_409_con_la_version_actual(espacio_a):
    c = espacio_a.consulta
    url = f"/api/v1/consultas/{c.pk}/"
    assert (
        espacio_a.cliente.patch(
            url, {"version": 1, "fecha": "2026-01-10"}, format="json"
        ).status_code
        == 200
    )
    r = espacio_a.cliente.patch(url, {"version": 1, "fecha": "2026-01-11"}, format="json")
    assert r.status_code == 409
    assert r.data["codigo"] == "version_vieja"
    assert r.data["version_actual"] == 2
    assert r.data["actual"]["fecha"] == "2026-01-10"


def test_no_se_puede_cambiar_numero_ni_paciente_ni_grupo(espacio_a):
    c = espacio_a.consulta
    r = espacio_a.cliente.patch(
        f"/api/v1/consultas/{c.pk}/",
        {"version": 1, "numero": 99, "grupo_etario": "bebe_menor", "estado": "terminada"},
        format="json",
    )
    assert r.status_code == 200
    c.refresh_from_db()
    assert (c.numero, c.grupo_etario, c.estado) == (1, "adulto", "abierta")


def test_registro_de_copias_se_ejecuta_al_crear_una_consulta_nueva(espacio_a, monkeypatch):
    llamadas = []
    monkeypatch.setitem(
        servicios.COPIAS_DESDE_ANTERIOR,
        "prueba",
        lambda ant, nueva: llamadas.append((ant.numero, nueva.numero)),
    )
    servicios.crear_consulta(paciente=espacio_a.paciente)
    assert llamadas == [(1, 2)]


def test_un_modulo_no_puede_declarar_su_copia_dos_veces(monkeypatch):
    monkeypatch.setattr(servicios, "COPIAS_DESDE_ANTERIOR", {})
    servicios.copia_desde_anterior("signos")(lambda a, n: None)
    with pytest.raises(ValueError):
        servicios.copia_desde_anterior("signos")(lambda a, n: None)


def test_la_consulta_nueva_no_borra_las_anteriores(espacio_a):
    for _ in range(3):
        servicios.crear_consulta(paciente=espacio_a.paciente)
    assert Consulta.objects.filter(paciente=espacio_a.paciente).count() == 4
