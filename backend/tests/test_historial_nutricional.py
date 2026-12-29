import pytest

from nutricion.alimentos.models import EquivalenciaMedida, FactorPropio, MedidaCasera
from nutricion.alimentos.recetas import IngredienteReceta, Receta
from nutricion.planes.models import ComidaPlan, ItemPlan, PlanAlimentacion
from nutricion.planes.servicios import nueva_version, publicar


def crear_registro(tipo, espacio):
    nutri = espacio.nutricionista
    plan = PlanAlimentacion.objects.create(nutricionista=nutri, consulta=espacio.consulta)
    comida = ComidaPlan.objects.create(
        nutricionista=nutri, plan=plan, dia=1, tiempo_comida="Desayuno"
    )
    return {
        "item": lambda: ItemPlan.objects.create(
            nutricionista=nutri, comida=comida, tipo="alimento", alimento=espacio.alimento,
            nombre="Pan", nutrientes={"energia_kcal": 100},
        ),
        "comida": lambda: comida,
        "ingrediente": lambda: IngredienteReceta.objects.create(
            receta=espacio.receta, alimento=espacio.alimento, cantidad_g=10
        ),
        "factor": lambda: FactorPropio.objects.create(
            nutricionista=nutri, alimento=espacio.alimento_comun, factor_correccion=1
        ),
        "medida": lambda: espacio.medida,
        "equivalencia": lambda: EquivalenciaMedida.objects.create(
            medida=espacio.medida, alimento=espacio.alimento, gramos=10
        ),
    }[tipo]()


def historial_del_espacio(modelo, tipo, nutri):
    historial = modelo.history.all()
    if tipo == "ingrediente":
        recetas = Receta.history.filter(nutricionista=nutri).values("id")
        return historial.filter(receta_id__in=recetas)
    if tipo == "equivalencia":
        return historial.filter(
            medida_id__in=MedidaCasera.history.filter(nutricionista=nutri).values("id")
        )
    return historial.filter(nutricionista=nutri)


@pytest.mark.parametrize(
    ("tipo", "campo", "valor"),
    [
        ("item", "nombre", "Arroz"),
        ("comida", "tiempo_comida", "Almuerzo"),
        ("ingrediente", "cantidad_g", 20),
        ("factor", "factor_correccion", 2),
        ("medida", "nombre", "Vaso"),
        ("equivalencia", "gramos", 20),
    ],
)
def test_historial_nutricional_ciclo_y_aislamiento(espacio_a, espacio_b, tipo, campo, valor):
    registro = crear_registro(tipo, espacio_a)
    ajeno = crear_registro(tipo, espacio_b)
    modelo, pk = type(registro), registro.pk
    setattr(registro, campo, valor)
    registro.save()
    registro.delete()

    historial = historial_del_espacio(modelo, tipo, espacio_a.nutricionista)
    cambios = list(historial.filter(id=pk))
    assert sorted(c.history_type for c in cambios) == sorted(["+", "~", "-"])
    cambio = next(c for c in cambios if c.history_type == "~")
    assert getattr(cambio, campo) == valor
    assert not historial.filter(id=ajeno.pk).exists()
    assert historial_del_espacio(modelo, tipo, espacio_b.nutricionista).filter(id=ajeno.pk).exists()


def test_api_registra_autor_y_rechaza_edicion_ajena(espacio_a, espacio_b):
    item = crear_registro("item", espacio_a)
    url = f"/api/v1/items/{item.pk}/"
    datos = {"version": item.version, "cantidad_g": 75}
    assert espacio_b.cliente.patch(url, datos, format="json").status_code == 404
    respuesta = espacio_a.cliente.patch(url, datos, format="json")
    assert respuesta.status_code == 200
    ultimo = item.history.first()
    assert ultimo.history_type == "~"
    assert ultimo.history_user == espacio_a.nutricionista.usuario
    assert espacio_b.cliente.delete(url).status_code == 404
    assert item.history.count() == 2


def test_api_guarda_el_item_calculado_desde_el_alta(espacio_a):
    comida = crear_registro("comida", espacio_a)
    respuesta = espacio_a.cliente.post(
        f"/api/v1/comidas/{comida.pk}/items/",
        {"tipo": "alimento", "alimento": str(espacio_a.alimento.pk), "cantidad_g": 50},
        format="json",
    )
    assert respuesta.status_code == 201
    item = ItemPlan.objects.get(pk=respuesta.data["id"])
    assert item.history.count() == 1
    assert item.history.first().nutrientes["energia_kcal"] == 50
    assert item.history.first().history_user == espacio_a.nutricionista.usuario


def test_publicar_y_copiar_conserva_datos_e_historial(espacio_a):
    item = crear_registro("item", espacio_a)
    plan = publicar(item.comida.plan)
    limites = plan.limites_semaforo.copy()
    nutrientes = item.nutrientes.copy()
    alimento = espacio_a.alimento
    alimento.energia_kcal = 999
    alimento.save()
    copia = nueva_version(plan)
    nuevo_item = ItemPlan.objects.get(comida__plan=copia)
    nuevo_item.nutrientes = {"energia_kcal": 999}
    nuevo_item.save()

    plan.refresh_from_db()
    item.refresh_from_db()
    assert plan.limites_semaforo == limites
    assert item.nutrientes == nutrientes
    assert item.history.count() == 1
    assert nuevo_item.history.count() == 2
