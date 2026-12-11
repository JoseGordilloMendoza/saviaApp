from rest_framework.test import APIClient


def test_esquema_openapi_se_genera_para_el_administrador(administrador):
    cliente = APIClient()
    cliente.force_authenticate(administrador)
    r = cliente.get("/api/esquema/?format=json")
    assert r.status_code == 200
    rutas = r.json()["paths"]
    assert "/api/v1/auth/ingreso/" in rutas and "/api/v1/consultas/{id}/terminar/" in rutas


def test_esquema_no_es_publico_fuera_de_desarrollo(db):
    assert APIClient().get("/api/esquema/").status_code in (401, 403)
