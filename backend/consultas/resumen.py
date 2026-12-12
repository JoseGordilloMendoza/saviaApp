"""Datos del resumen de la consulta (FR-012), ya calculados para mostrarlos."""

from nutricion.calculos import actividad, grasa, nutrientes
from nutricion.calculos import antropometria as antro
from nutricion.planes.servicios import plan_publicado, promedio_diario

from .modelos.estilo_vida import EstiloVida, ModoActividad
from .modelos.historia_clinica import HistoriaClinica
from .modelos.mediciones import MedicionBasica
from .modelos.signos_vitales import SignosVitales
from .models import Consulta


def _sin_dato(motivo: str) -> dict:
    return {"valor": None, "motivo": motivo}


def _medida(valor, unidad: str, motivo: str) -> dict:
    return _sin_dato(motivo) if valor is None else antro.con_valor(valor, unidad)


def _antropometria(consulta: Consulta, medicion) -> dict | None:
    """Medidas del resumen (FR-012). Lo calculado solo se entrega para adultos."""
    if medicion is None:
        return None
    sexo = consulta.paciente.sexo
    medidas = {
        "talla": _medida(medicion.talla_cm, "cm", "falta_talla"),
        "cintura_medida": _medida(medicion.cintura, "cm", "falta_cintura"),
    }
    if consulta.grupo_etario != "adulto":
        solo_adultos = _sin_dato("solo_adultos")
        return {
            **medidas,
            "imc": solo_adultos,
            "cintura": solo_adultos,
            "porcentaje_grasa": solo_adultos,
        }
    estimada = grasa.porcentaje_grasa(medicion.talla_cm, medicion.cintura, sexo)
    return {
        **medidas,
        "imc": antro.imc(medicion.peso_actual, medicion.talla_cm),
        "cintura": antro.riesgo_por_cintura(medicion.cintura, sexo),
        "porcentaje_grasa": {
            **estimada["promedio"],
            "clasificacion": estimada["clasificacion"],
            "provisional": estimada["provisional"],
        },
    }


def _intervencion(consulta: Consulta) -> dict | None:
    """La dieta vigente: su energía y macronutrientes como promedio diario del plan."""
    plan = plan_publicado(consulta.paciente)
    if plan is None:
        return None
    dias, promedio = promedio_diario(plan)
    return {
        "publicado_en": plan.publicado_en,
        "dias": dias,
        "promedio_diario": nutrientes.a_respuesta(promedio),
        "porcentajes": nutrientes.porcentajes_a_respuesta(nutrientes.porcentaje_energia(promedio)),
    }


def construir_resumen(consulta: Consulta) -> dict:
    paciente = consulta.paciente
    signos = SignosVitales.objects.filter(consulta=consulta).first()
    historia = HistoriaClinica.objects.filter(consulta=consulta).first()
    estilo = EstiloVida.objects.filter(consulta=consulta).first()
    medicion = MedicionBasica.objects.filter(consulta=consulta).first()

    diagnosticos = (
        [
            {"condicion": c.condicion, "anio_diagnostico": c.anio_diagnostico}
            for c in historia.condiciones.all()
        ]
        if historia
        else []
    )
    # El nivel y las horas se conservan al cambiar de modo: el resumen muestra solo el vigente.
    estandar = estilo is not None and estilo.modo == ModoActividad.ESTANDAR
    nivel = next((n for n in actividad.niveles() if estandar and n["nivel"] == estilo.nivel), None)
    return {
        "consulta": {
            "id": consulta.pk,
            "numero": consulta.numero,
            "fecha": consulta.fecha,
            "estado": consulta.estado,
        },
        "paciente": {
            "id": paciente.pk,
            "nombres": paciente.nombres,
            "apellidos": paciente.apellidos,
        },
        "numero_consultas": Consulta.objects.filter(paciente=paciente).count(),
        # Las siguientes secciones se completan con sus historias (3, 5 y 6)
        "peso_actual": antro.con_valor(medicion.peso_actual, "kg")
        if medicion and medicion.peso_actual is not None
        else _sin_dato("falta_peso"),
        "cumplimiento": None,  # sin seguimiento todavía: «Sin datos» (P-14)
        "signos_vitales": {
            "presion_sistolica": signos.presion_sistolica if signos else None,
            "presion_diastolica": signos.presion_diastolica if signos else None,
            "glucosa_capilar": float(signos.glucosa_capilar)
            if signos and signos.glucosa_capilar is not None
            else None,
        },
        "diagnosticos": diagnosticos,
        "medicamentos": [m.nombre_generico for m in consulta.medicamentos.all()],
        "suplementos": [s.tipo for s in consulta.suplementos.all()],
        "actividad_fisica": {
            "modo": estilo.modo if estilo else None,
            "nivel": nivel["nombre"] if nivel else None,
            "factor": actividad.factor(estilo.nivel, paciente.sexo) if nivel else None,
            "horas": float(actividad.suma_horas(estilo.actividades))
            if estilo and not estandar and estilo.actividades
            else None,
        },
        "antropometria": _antropometria(consulta, medicion),
        "intervencion": _intervencion(consulta),
        "actividad_reciente": None,
    }
