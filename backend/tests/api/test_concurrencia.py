"""PATCH con versión vieja → 409 `version_vieja` en cada módulo de la consulta (R-06)."""

import pytest

MODULOS = [
    ("nota", {"contenido_html": "<p>x</p>"}),
    ("signos-vitales", {"presion_sistolica": 120}),
    ("historia-clinica", {"motivo": "x"}),
    ("estilo-vida", {"nivel": "activo"}),
]


@pytest.mark.parametrize("modulo, cambio", MODULOS, ids=[m for m, _ in MODULOS])
def test_version_vieja_devuelve_409_con_lo_actual(modulo, cambio, espacio_a):
    url = f"/api/v1/consultas/{espacio_a.consulta.pk}/{modulo}/"
    version = espacio_a.cliente.get(url).data["version"]
    assert (
        espacio_a.cliente.patch(url, {"version": version, **cambio}, format="json").status_code
        == 200
    )
    r = espacio_a.cliente.patch(url, {"version": version, **cambio}, format="json")
    assert r.status_code == 409
    assert r.data["codigo"] == "version_vieja"
    assert r.data["version_actual"] == version + 1


def test_patch_sin_version_es_400(espacio_a):
    url = f"/api/v1/consultas/{espacio_a.consulta.pk}/signos-vitales/"
    r = espacio_a.cliente.patch(url, {"presion_sistolica": 120}, format="json")
    assert r.status_code == 400
    assert "version" in r.data["campos"]


def test_medicamento_con_version_vieja(espacio_a):
    url = f"/api/v1/consultas/{espacio_a.consulta.pk}/medicamentos/{espacio_a.medicamento.pk}/"
    assert (
        espacio_a.cliente.patch(url, {"version": 1, "dosis": "1"}, format="json").status_code == 200
    )
    r = espacio_a.cliente.patch(url, {"version": 1, "dosis": "2"}, format="json")
    assert r.status_code == 409 and r.data["codigo"] == "version_vieja"
