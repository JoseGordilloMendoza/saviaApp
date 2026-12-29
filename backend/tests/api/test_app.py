"""App del paciente y del tutor (historia 6): solo planes publicados y solo lo vinculado."""

from datetime import date, timedelta

import pytest

from cuentas.models import Rol
from nutricion.alimentos.models import Alimento
from nutricion.planes import servicios
from nutricion.planes.models import ComidaPlan, ItemPlan, PlanAlimentacion
from tests.conftest import cliente_de
from tests.factories import ConsultaFactory, PacienteFactory, UsuarioFactory


@pytest.fixture
def adulto(espacio_a):
    usuario = UsuarioFactory(rol=Rol.PACIENTE)
    paciente = PacienteFactory(nutricionista=espacio_a.nutricionista, usuario_app=usuario)
    return paciente, cliente_de(usuario)


def _plan(paciente, publicar=True, gramos=100):
    nutri = paciente.nutricionista
    plan = PlanAlimentacion.objects.create(
        nutricionista=nutri, consulta=ConsultaFactory(paciente=paciente)
    )
    arroz = Alimento.objects.create(
        nutricionista=nutri,
        nombre="Arroz",
        estado="crudo",
        energia_kcal=356,
        porcentaje_rendimiento=100,
    )
    for dia in range(1, 8):
        comida = ComidaPlan.objects.create(
            nutricionista=nutri, plan=plan, dia=dia, tiempo_comida="Almuerzo"
        )
        ItemPlan.objects.create(
            nutricionista=nutri,
            comida=comida,
            tipo="alimento",
            alimento=arroz,
            nombre="Arroz",
            cantidad_g=gramos,
            preparacion="Cocer 20 minutos",
            pesos={"neto": {"valor": float(gramos), "unidad": "g"}},
            nutrientes={"energia_kcal": 356.0},
        )
    if publicar:
        servicios.publicar(plan)
    return plan


def test_un_adulto_ve_solo_su_ficha(adulto, espacio_a):
    paciente, cliente = adulto
    r = cliente.get("/api/v1/app/pacientes/")
    assert [p["id"] for p in r.data] == [str(paciente.id)]
    assert cliente.get(f"/api/v1/app/pacientes/{espacio_a.paciente.pk}/inicio/").status_code == 404


def test_el_tutor_ve_solo_a_sus_menores(tutor, espacio_a):
    cliente = cliente_de(tutor.usuario_app)
    menor = tutor.pacientes.first()
    assert [p["id"] for p in cliente.get("/api/v1/app/pacientes/").data] == [str(menor.id)]
    assert cliente.get(f"/api/v1/app/pacientes/{menor.id}/inicio/").status_code == 200
    ajeno = espacio_a.paciente
    assert cliente.get(f"/api/v1/app/pacientes/{ajeno.pk}/dieta/").status_code == 404


def test_otro_paciente_de_otro_espacio_es_404(adulto, espacio_b):
    _, cliente = adulto
    assert cliente.get(f"/api/v1/app/pacientes/{espacio_b.paciente.pk}/dieta/").status_code == 404


def test_la_nutricionista_no_entra_a_la_app(espacio_a):
    assert espacio_a.cliente.get("/api/v1/app/pacientes/").status_code == 403


def test_sin_plan_publicado_responde_204(adulto):
    paciente, cliente = adulto
    assert cliente.get(f"/api/v1/app/pacientes/{paciente.id}/dieta/").status_code == 204
    assert cliente.get(f"/api/v1/app/pacientes/{paciente.id}/lista-compras/").status_code == 204
    assert cliente.get(f"/api/v1/app/pacientes/{paciente.id}/inicio/").data["tiene_plan"] is False


def test_un_borrador_no_aparece(adulto):
    paciente, cliente = adulto
    _plan(paciente, publicar=False)
    assert cliente.get(f"/api/v1/app/pacientes/{paciente.id}/dieta/").status_code == 204


def test_dieta_del_dia_y_preparacion(adulto):
    paciente, cliente = adulto
    _plan(paciente)
    hoy = date.today()
    r = cliente.get(f"/api/v1/app/pacientes/{paciente.id}/dieta/", {"fecha": hoy.isoformat()})
    assert r.status_code == 200 and r.data["dia"] == hoy.isoweekday()
    item = r.data["comidas"][0]["items"][0]
    assert item["pesos"]["neto"]["valor"] == 100.0 and item["tiene_preparacion"]
    detalle = cliente.get(f"/api/v1/app/pacientes/{paciente.id}/preparaciones/{item['id']}/")
    assert detalle.data["preparacion"] == "Cocer 20 minutos"


def test_dieta_publicada_incluye_porciones_de_receta(adulto):
    paciente, cliente = adulto
    plan = _plan(paciente, publicar=False)
    item = ItemPlan.objects.filter(comida__plan=plan, comida__dia=date.today().isoweekday()).first()
    item.tipo = "receta"
    item.porciones = 1.5
    item.save()
    servicios.publicar(plan)
    respuesta = cliente.get(f"/api/v1/app/pacientes/{paciente.id}/dieta/")
    fila = respuesta.data["comidas"][0]["items"][0]
    assert fila["tipo"] == "receta" and fila["porciones"] == 1.5


def test_fecha_mal_escrita_es_400(adulto):
    paciente, cliente = adulto
    _plan(paciente)
    r = cliente.get(f"/api/v1/app/pacientes/{paciente.id}/dieta/", {"fecha": "ayer"})
    assert r.status_code == 400


def test_lista_de_compras_suma_el_rango(adulto):
    paciente, cliente = adulto
    _plan(paciente)
    desde = date.today()
    r = cliente.get(
        f"/api/v1/app/pacientes/{paciente.id}/lista-compras/",
        {"desde": desde.isoformat(), "hasta": (desde + timedelta(days=6)).isoformat()},
    )
    assert r.status_code == 200
    assert r.data["items"][0]["cantidad"]["valor"] == 700.0  # 7 días × 100 g
    assert r.data["items"][0]["bruto"]["valor"] == 700.0
    assert r.data["provisional"] is True


def test_rango_de_compras_invalido(adulto):
    paciente, cliente = adulto
    _plan(paciente)
    r = cliente.get(
        f"/api/v1/app/pacientes/{paciente.id}/lista-compras/",
        {"desde": "2026-12-10", "hasta": "2026-12-01"},
    )
    assert r.status_code == 400


def test_un_alimento_ajeno_en_preparaciones_es_404(adulto):
    paciente, cliente = adulto
    _plan(paciente)
    r = cliente.get(
        f"/api/v1/app/pacientes/{paciente.id}/preparaciones/00000000-0000-0000-0000-000000000000/"
    )
    assert r.status_code == 404
