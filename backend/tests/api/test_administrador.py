"""El administrador crea cuentas pero nunca ve datos de pacientes (T040, constitución I)."""

import pytest
from django.contrib import admin

from cuentas.models import Rol
from tests.conftest import cliente_de

RUTAS_DE_PACIENTES = [
    ("get", "/api/v1/pacientes/"),
    ("post", "/api/v1/pacientes/"),
    ("get", "/api/v1/etiquetas/"),
]


@pytest.mark.parametrize("metodo, ruta", RUTAS_DE_PACIENTES)
def test_administrador_recibe_403_en_datos_de_pacientes(metodo, ruta, administrador):
    r = getattr(cliente_de(administrador), metodo)(ruta, {}, format="json")
    assert r.status_code == 403
    assert r.data["codigo"] == "sin_permiso"


def test_administrador_recibe_403_en_un_paciente_concreto(administrador, espacio_a):
    cliente = cliente_de(administrador)
    base = f"/api/v1/pacientes/{espacio_a.paciente.pk}/"
    for ruta in (base, base + "nota-permanente/"):
        assert cliente.get(ruta).status_code == 403
    assert (
        cliente.post(base + "cuenta-app/", {"correo": "x@ejemplo.test"}, format="json").status_code
        == 403
    )


def test_el_panel_de_administracion_no_lista_modelos_de_pacientes():
    registrados = {modelo._meta.app_label for modelo in admin.site._registry}
    assert "pacientes" not in registrados
    assert "consultas" not in registrados
    assert "cuentas" in registrados


def test_el_administrador_no_tiene_espacio_de_nutricionista(administrador):
    assert administrador.rol == Rol.ADMINISTRADOR
    assert not hasattr(administrador, "nutricionista")
