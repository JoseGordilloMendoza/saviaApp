"""Agenda: cruces sin bloquear, citas pasadas conservadas y aislamiento entre espacios."""

from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from django.utils import timezone

from pacientes.citas import Cita


def _crear(espacio, inicio, minutos=30, paciente=None):
    return espacio.cliente.post(
        "/api/v1/citas/",
        {
            "paciente": str((paciente or espacio.paciente).pk),
            "inicio": inicio.isoformat(),
            "fin": (inicio + timedelta(minutes=minutos)).isoformat(),
        },
        format="json",
    )


def _hora(dias=3, hora=10):
    base = timezone.now() + timedelta(days=dias)
    return base.replace(hour=hora, minute=0, second=0, microsecond=0)


def test_alta_sin_cruce(espacio_a):
    r = _crear(espacio_a, _hora())
    assert r.status_code == 201
    assert r.data["cruces"] == []
    assert r.data["paciente_nombre"] and "anios" in r.data["paciente_edad"]


def test_un_cruce_se_avisa_pero_no_bloquea(espacio_a):
    _crear(espacio_a, _hora(hora=10))
    r = _crear(espacio_a, _hora(hora=10) + timedelta(minutes=15))
    assert r.status_code == 201
    assert len(r.data["cruces"]) == 1
    assert Cita.objects.filter(nutricionista=espacio_a.nutricionista).count() >= 2


def test_citas_consecutivas_no_se_cruzan(espacio_a):
    _crear(espacio_a, _hora(hora=14))
    r = _crear(espacio_a, _hora(hora=14) + timedelta(minutes=30))
    assert r.data["cruces"] == []


def test_fin_antes_del_inicio_se_rechaza(espacio_a):
    inicio = _hora()
    r = espacio_a.cliente.post(
        "/api/v1/citas/",
        {
            "paciente": str(espacio_a.paciente.pk),
            "inicio": inicio.isoformat(),
            "fin": (inicio - timedelta(minutes=5)).isoformat(),
        },
        format="json",
    )
    assert r.status_code == 400 and "fin" in r.data["campos"]


def test_las_citas_pasadas_se_conservan_y_se_filtran_por_fechas(espacio_a):
    pasada = _hora(dias=-40)
    futura = _hora(dias=5)
    assert _crear(espacio_a, pasada).status_code == 201
    assert _crear(espacio_a, futura).status_code == 201
    todas = espacio_a.cliente.get("/api/v1/citas/")
    assert todas.data["count"] >= 2
    dia = pasada.date().isoformat()
    r = espacio_a.cliente.get(f"/api/v1/citas/?desde={dia}&hasta={dia}")
    assert [c["inicio"][:10] for c in r.data["results"]] == [dia]


def test_paciente_de_otro_espacio_se_rechaza(espacio_a, espacio_b):
    r = _crear(espacio_a, _hora(), paciente=espacio_b.paciente)
    assert r.status_code == 400


def test_otra_nutricionista_no_ve_ni_toca_las_citas(espacio_a, espacio_b):
    cita = _crear(espacio_a, _hora()).data["id"]
    assert all(c["id"] != cita for c in espacio_b.cliente.get("/api/v1/citas/").data["results"])
    assert espacio_b.cliente.delete(f"/api/v1/citas/{cita}/").status_code == 404


def test_inicio_filtra_dia_de_lima_y_espacio(espacio_a, espacio_b):
    zona = ZoneInfo("America/Lima")
    inicio = datetime(2026, 12, 10, tzinfo=zona)
    primera = _crear(espacio_a, inicio).data["id"]
    ultima = _crear(espacio_a, inicio + timedelta(hours=23, minutes=59)).data["id"]
    _crear(espacio_a, inicio - timedelta(minutes=1))
    _crear(espacio_a, inicio + timedelta(days=1))
    _crear(espacio_b, inicio + timedelta(hours=12))
    respuesta = espacio_a.cliente.get("/api/v1/citas/?desde=2026-12-10&hasta=2026-12-10")
    assert respuesta.status_code == 200
    assert [c["id"] for c in respuesta.data["results"]] == [primera, ultima]


def test_mover_una_cita_devuelve_sus_cruces_y_borrar_la_quita(espacio_a):
    _crear(espacio_a, _hora(hora=9))
    otra = _crear(espacio_a, _hora(hora=11)).data
    r = espacio_a.cliente.patch(
        f"/api/v1/citas/{otra['id']}/",
        {
            "version": otra["version"],
            "inicio": _hora(hora=9).isoformat(),
            "fin": (_hora(hora=9) + timedelta(minutes=30)).isoformat(),
        },
        format="json",
    )
    assert r.status_code == 200 and len(r.data["cruces"]) == 1
    assert espacio_a.cliente.delete(f"/api/v1/citas/{otra['id']}/").status_code == 204
