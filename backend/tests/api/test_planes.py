"""Diagnóstico, requerimientos y plan de alimentación (historia 5)."""

from nutricion.alimentos.models import Alimento
from nutricion.planes.models import ItemPlan, PlanAlimentacion


def test_impresion_incluye_perfil_de_la_nutricionista(espacio_a):
    from tests.conftest import agregar_planes

    agregar_planes(espacio_a)
    nutricionista = espacio_a.nutricionista
    nutricionista.especialidad = "Nutrición clínica"
    nutricionista.contacto = "contacto@demo.test"
    nutricionista.save()
    respuesta = espacio_a.cliente.get(f"/api/v1/planes/{espacio_a.plan.pk}/impresion/")
    assert respuesta.status_code == 200
    assert respuesta.data["especialidad"] == "Nutrición clínica"
    assert respuesta.data["contacto"] == "contacto@demo.test"


def _plan_con_item(espacio, gramos=100):
    c = espacio.cliente
    plan = c.post(f"/api/v1/consultas/{espacio.consulta.pk}/planes/", {}, format="json").data
    comida = c.post(
        f"/api/v1/planes/{plan['id']}/comidas/",
        {"dia": 1, "tiempo_comida": "Desayuno"},
        format="json",
    ).data
    item = c.post(
        f"/api/v1/comidas/{comida['id']}/items/",
        {"tipo": "alimento", "alimento": str(espacio.alimento.pk), "cantidad_g": gramos},
        format="json",
    )
    return plan, comida, item


def test_el_item_copia_nutrientes_y_calcula_sobre_peso_neto(espacio_a):
    # el fixture ya ocupa la consulta con un borrador: se usa una consulta nueva
    _, _, r = _plan_con_item(espacio_a, 150)
    assert r.status_code == 201
    assert r.data["nutrientes"]["energia_kcal"] == 150.0
    assert r.data["pesos"]["neto"] == {"valor": 150.0, "unidad": "g"}


def test_cambiar_el_alimento_no_altera_un_item_ya_agregado(espacio_a):
    _, _, r = _plan_con_item(espacio_a)
    Alimento.objects.filter(pk=espacio_a.alimento.pk).update(energia_kcal=999)
    assert ItemPlan.objects.get(pk=r.data["id"]).nutrientes["energia_kcal"] == 100.0


def test_publicar_congela_y_un_plan_publicado_no_se_edita(espacio_a):
    c = espacio_a.cliente
    plan, comida, _ = _plan_con_item(espacio_a)
    c.patch(
        f"/api/v1/consultas/{espacio_a.consulta.pk}/requerimiento/",
        {"version": 1, "energia_kcal": 2000},
        format="json",
    )
    r = c.post(f"/api/v1/planes/{plan['id']}/publicar/")
    assert r.status_code == 200 and r.data["estado"] == "publicado"
    assert r.data["requerimiento"]["energia_kcal"] == 2000.0
    assert r.data["por_dia"][0]["adecuacion"]["energia_kcal"]["valor"] == 5.0
    r = c.patch(
        f"/api/v1/comidas/{comida['id']}/",
        {"version": 1, "tiempo_comida": "Cena"},
        format="json",
    )
    assert r.status_code == 409 and r.data["codigo"] == "plan_publicado"


def test_publicar_un_plan_vacio_se_rechaza(espacio_a):
    from tests.conftest import agregar_planes

    agregar_planes(espacio_a)
    espacio_a.item.delete()
    r = espacio_a.cliente.post(f"/api/v1/planes/{espacio_a.plan.pk}/publicar/")
    assert r.status_code == 409 and r.data["codigo"] == "plan_vacio"


def test_nueva_version_copia_y_reemplaza_al_publicar(espacio_a):
    from tests.conftest import agregar_planes

    agregar_planes(espacio_a)
    c = espacio_a.cliente
    r = c.post(f"/api/v1/planes/{espacio_a.plan_publicado.pk}/nueva-version/")
    assert r.status_code == 201 and r.data["estado"] == "borrador"
    assert r.data["numero_version"] == 2
    again = c.post(f"/api/v1/planes/{espacio_a.plan_publicado.pk}/nueva-version/")
    assert again.status_code == 409
    c.post(f"/api/v1/planes/{r.data['id']}/publicar/")  # vacío copia sin ítems: 409
    assert PlanAlimentacion.objects.filter(pk=espacio_a.plan_publicado.pk).exists()


def test_semaforo_propio_valida_limites(espacio_a):
    c = espacio_a.cliente
    r = c.patch(
        "/api/v1/configuracion/semaforo/",
        {"version": 1, "limite_inferior": 95},
        format="json",
    )
    assert r.status_code == 400
    r = c.patch(
        "/api/v1/configuracion/semaforo/",
        {"version": 1, "limite_inferior": 70, "limite_superior": 130},
        format="json",
    )
    assert r.status_code == 200


def test_diagnostico_se_confirma_y_editar_lo_vuelve_a_borrador(espacio_a):
    c = espacio_a.cliente
    base = f"/api/v1/consultas/{espacio_a.consulta.pk}/diagnostico/"
    assert c.get(base).data["estado"] == "borrador"
    assert c.post(base + "confirmar/").data["estado"] == "confirmado"
    v = c.get(base).data["version"]
    r = c.patch(base, {"version": v, "problema": "Exceso de peso"}, format="json")
    assert r.data["estado"] == "borrador"


def test_requerimiento_en_g_por_kg_sin_peso_dice_falta_peso(espacio_a):
    c = espacio_a.cliente
    url = f"/api/v1/consultas/{espacio_a.consulta.pk}/requerimiento/"
    c.get(url)
    r = c.patch(url, {"version": 1, "proteinas_g": 80}, format="json")
    assert r.data["por_kg"]["proteinas_g"]["motivo"] == "falta_peso"
