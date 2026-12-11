"""Datos del resumen de la consulta (FR-012), ya calculados para mostrarlos."""

from nutricion.calculos import actividad
from nutricion.calculos import antropometria as antro

from .modelos.estilo_vida import EstiloVida
from .modelos.historia_clinica import HistoriaClinica
from .modelos.mediciones import MedicionBasica
from .modelos.signos_vitales import SignosVitales
from .models import Consulta


def _sin_dato(motivo: str) -> dict:
    return {"valor": None, "motivo": motivo}


def _antropometria(consulta: Consulta, medicion) -> dict | None:
    """IMC y cintura para el resumen; `None` si no hay medidas o el paciente no es adulto."""
    if medicion is None or consulta.grupo_etario != "adulto":
        return None
    sexo = consulta.paciente.sexo
    return {
        "imc": antro.imc(medicion.peso_actual, medicion.talla_cm),
        "cintura": antro.riesgo_por_cintura(medicion.cintura, sexo),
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
    nivel = next((n for n in actividad.niveles() if estilo and n["nivel"] == estilo.nivel), None)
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
            if estilo and estilo.actividades
            else None,
        },
        "antropometria": _antropometria(consulta, medicion),
        "intervencion": None,
        "actividad_reciente": None,
    }
