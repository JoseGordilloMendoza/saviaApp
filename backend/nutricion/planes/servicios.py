"""Reglas del plan: copiar nutrientes, publicar y crear versiones (FR-033, FR-037)."""

from decimal import Decimal

from django.db import transaction
from django.db.models import Max
from django.utils import timezone

from nutricion.alimentos.models import Alimento, EquivalenciaMedida, FactorPropio, RendimientoPropio
from nutricion.calculos import adecuacion as semaforo
from nutricion.calculos import nutrientes as calc
from nutricion.calculos import pesos

from .models import (
    ComidaPlan,
    EstadoPlan,
    ItemPlan,
    PlanAlimentacion,
    TipoItem,
)

CLAVES = list(calc.NUTRIENTES)


def a_json(nutrientes: dict) -> dict:
    return {k: None if v is None else float(v) for k, v in nutrientes.items()}


def de_json(datos: dict) -> dict:
    return {k: None if datos.get(k) is None else Decimal(str(datos[k])) for k in CLAVES}


def limites_de(plan: PlanAlimentacion) -> dict:
    """Los límites congelados del plan publicado o, en borrador, los vigentes de su espacio."""
    if plan.limites_semaforo:
        return plan.limites_semaforo
    config = plan.nutricionista
    return {"inferior": float(config.limite_inferior), "superior": float(config.limite_superior)}


def requerimiento_de(plan: PlanAlimentacion) -> dict | None:
    if plan.estado != EstadoPlan.BORRADOR:
        return plan.requerimiento
    return requerimiento_actual(plan.consulta)


def requerimiento_actual(consulta) -> dict | None:
    from consultas.modelos.diagnostico import Requerimiento

    req = Requerimiento.objects.filter(consulta=consulta).first()
    if req is None:
        return None
    datos = {
        "energia_kcal": req.energia_kcal,
        "proteinas_g": req.proteinas_g,
        "carbohidratos_g": req.carbohidratos_g,
        "grasas_g": req.grasas_g,
        "agua_ml": req.agua_ml,
    }
    return {k: None if v is None else float(v) for k, v in datos.items()}


def factores_propios(espacio) -> dict:
    return dict(
        FactorPropio.objects.filter(nutricionista=espacio).values_list(
            "alimento_id", "factor_correccion"
        )
    )


def rendimientos_propios(espacio) -> dict:
    return dict(
        RendimientoPropio.objects.filter(nutricionista=espacio).values_list(
            "alimento_id", "porcentaje_rendimiento"
        )
    )


def armar_contenido(plan, *, tipo, alimento=None, receta=None, cantidad_g=None, porciones=None):
    """Nombre, nutrientes, pesos e ingredientes de un ítem, calculados con los datos de hoy."""
    if tipo == TipoItem.ALIMENTO:
        equivalencias = [
            (e.medida.nombre, e.gramos)
            for e in EquivalenciaMedida.objects.filter(alimento=alimento).select_related("medida")
            if e.medida.nutricionista_id in (None, plan.nutricionista_id)
        ]
        return {
            "nombre": alimento.nombre,
            "nutrientes": a_json(calc.por_cantidad(alimento, cantidad_g)),
            "pesos": pesos.pesos_de_item(
                alimento, cantidad_g, factores_propios(plan.nutricionista), equivalencias
            ),
            "ingredientes": [],
        }
    escala = Decimal(str(porciones)) / receta.porciones
    ingredientes = list(receta.ingredientes.select_related("alimento"))
    total = calc.sumar(calc.por_cantidad(i.alimento, i.cantidad_g) for i in ingredientes)
    gramos = sum((Decimal(i.cantidad_g) for i in ingredientes), Decimal(0)) * escala
    return {
        "nombre": receta.nombre,
        "nutrientes": a_json({k: None if v is None else v * escala for k, v in total.items()}),
        "pesos": {"neto": {"valor": float(round(gramos, 1)), "unidad": "g"}},
        "ingredientes": [
            {
                "nombre": i.alimento.nombre,
                "cantidad_g": float(round(Decimal(i.cantidad_g) * escala, 1)),
            }
            for i in ingredientes
        ],
    }


def totales(items) -> dict:
    return a_json(calc.sumar(de_json(i.nutrientes) for i in items))


def plan_publicado(paciente):
    """La dieta vigente del paciente, o `None` si todavía no tiene una publicada."""
    return (
        PlanAlimentacion.objects.filter(consulta__paciente=paciente, estado=EstadoPlan.PUBLICADO)
        .order_by("-publicado_en")
        .first()
    )


def promedio_diario(plan: PlanAlimentacion) -> tuple[int, dict]:
    """Días con alimentos y promedio de sus nutrientes; los días del plan pueden ser distintos."""
    items = [(c.dia, i) for c in plan.comidas.prefetch_related("items") for i in c.items.all()]
    dias = len({dia for dia, _ in items})
    total = calc.sumar(de_json(i.nutrientes) for _, i in items)
    return dias, calc.dividir(total, dias) if dias else total


def adecuaciones(total: dict, requerimiento, limites) -> dict:
    req = requerimiento or {}
    return {
        clave: semaforo.adecuacion(
            total.get(clave),
            req.get(clave),
            limites["inferior"],
            limites["superior"],
        )
        for clave in semaforo.NUTRIENTES
    }


@transaction.atomic
def publicar(plan: PlanAlimentacion) -> PlanAlimentacion:
    """Congela límites y requerimiento; el plan publicado anterior del paciente se reemplaza."""
    config = plan.nutricionista
    PlanAlimentacion.objects.filter(
        consulta__paciente=plan.consulta.paciente, estado=EstadoPlan.PUBLICADO
    ).update(estado=EstadoPlan.REEMPLAZADO)
    plan.estado = EstadoPlan.PUBLICADO
    plan.publicado_en = timezone.now()
    plan.limites_semaforo = {
        "inferior": float(config.limite_inferior),
        "superior": float(config.limite_superior),
    }
    plan.requerimiento = requerimiento_actual(plan.consulta)
    plan.save()
    return plan


def siguiente_numero(consulta) -> int:
    return (
        PlanAlimentacion.objects.filter(consulta=consulta).aggregate(m=Max("numero_version"))["m"]
        or 0
    ) + 1


@transaction.atomic
def nueva_version(plan: PlanAlimentacion) -> PlanAlimentacion:
    """Copia un plan publicado como borrador nuevo; el publicado sigue visible hasta publicar."""
    copia = PlanAlimentacion.objects.create(
        nutricionista=plan.nutricionista,
        consulta=plan.consulta,
        numero_version=siguiente_numero(plan.consulta),
    )
    for comida in plan.comidas.all():
        nueva = ComidaPlan.objects.create(
            nutricionista=plan.nutricionista,
            plan=copia,
            dia=comida.dia,
            tiempo_comida=comida.tiempo_comida,
            orden=comida.orden,
        )
        for item in comida.items.all():
            ItemPlan.objects.create(
                nutricionista=plan.nutricionista,
                comida=nueva,
                tipo=item.tipo,
                alimento=item.alimento,
                receta=item.receta,
                nombre=item.nombre,
                cantidad_g=item.cantidad_g,
                porciones=item.porciones,
                preparacion=item.preparacion,
                nutrientes=item.nutrientes,
                pesos=item.pesos,
                ingredientes=item.ingredientes,
                orden=item.orden,
            )
    return copia


def _linea(alimento, neto_g, factores, rendimientos) -> dict:
    """Una línea para la lista de compras: el cocido se agrupa bajo su crudo equivalente."""
    base = alimento
    if alimento.estado == "cocido" and alimento.crudo_equivalente_id:
        base = alimento.crudo_equivalente
    return {
        "clave": str(base.pk),
        "nombre": base.nombre,
        "estado": alimento.estado,
        "neto_g": neto_g,
        "factor": pesos.factor_aplicable(alimento, factores),
        "rendimiento": rendimientos.get(base.pk, base.porcentaje_rendimiento),
    }


def lineas_de_compra(item: ItemPlan, repeticiones: int, factores, rendimientos=None) -> list[dict]:
    """Líneas de compra de un ítem del plan repetido `repeticiones` veces en el rango."""
    rendimientos = rendimientos or {}
    if item.tipo == TipoItem.ALIMENTO and item.alimento_id:
        return [
            _linea(item.alimento, Decimal(item.cantidad_g) * repeticiones, factores, rendimientos)
        ]
    lineas = []
    for ing in item.ingredientes:
        alimento = (
            Alimento.objects.filter(pk=ing.get("alimento")).first() if ing.get("alimento") else None
        )
        if alimento is None:  # receta anterior o alimento borrado: no se puede convertir
            lineas.append(
                {
                    "clave": f"nombre:{ing['nombre']}",
                    "nombre": ing["nombre"],
                    "estado": "cocido",
                    "neto_g": Decimal(str(ing["cantidad_g"])) * repeticiones,
                    "factor": None,
                    "rendimiento": None,
                }
            )
        else:
            lineas.append(
                _linea(
                    alimento, Decimal(str(ing["cantidad_g"])) * repeticiones, factores, rendimientos
                )
            )
    return lineas
