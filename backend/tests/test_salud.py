"""`/api/salud/`: lo consulta Render; no exige sesión ni toca datos."""


def test_salud_responde_sin_sesion(client):
    r = client.get("/api/salud/")
    assert r.status_code == 200
    assert r.json() == {"estado": "ok"}
