"""Servicio de consultas: alta con número correlativo y grupo etario (FR-050, FR-052).

Cada módulo de la consulta (signos, historia clínica, estilo de vida...) declara aquí cómo se
copia desde la consulta anterior con `@copia_desde_anterior("nombre")`. Al crear una consulta
nueva, el servicio ejecuta todas las copias registradas (data-model.md, convención [C]).
"""

from collections.abc import Callable

from django.db import transaction
from django.db.models import Max
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from nucleo.errores import Conflicto
from nutricion.calculos.edad import grupo_etario
from pacientes.models import Paciente

from .models import Consulta, EstadoConsulta

CopiaDesdeAnterior = Callable[[Consulta, Consulta], None]

# nombre del módulo -> función(anterior, nueva)
COPIAS_DESDE_ANTERIOR: dict[str, CopiaDesdeAnterior] = {}


def copia_desde_anterior(nombre: str):
    """Registra cómo copia un módulo sus datos de la consulta anterior a la nueva."""

    def registrar(funcion: CopiaDesdeAnterior) -> CopiaDesdeAnterior:
        if nombre in COPIAS_DESDE_ANTERIOR:
            raise ValueError(f"El módulo {nombre!r} ya declaró su copia.")
        COPIAS_DESDE_ANTERIOR[nombre] = funcion
        return funcion

    return registrar


def calcular_grupo(paciente: Paciente, fecha) -> str:
    try:
        return grupo_etario(
            paciente.fecha_nacimiento,
            fecha,
            gestante=paciente.gestante,
            lactancia=paciente.lactancia,
        ).value
    except ValueError as error:
        raise ValidationError(
            {"fecha": ["La fecha es anterior al nacimiento del paciente."]}
        ) from error


@transaction.atomic
def crear_consulta(*, paciente: Paciente, fecha=None, inicio=None) -> Consulta:
    """Crea la consulta siguiente del paciente: número correlativo, grupo y copias."""
    ahora = timezone.now()
    inicio = inicio or ahora
    fecha = fecha or timezone.localtime(inicio).date()
    grupo = calcular_grupo(paciente, fecha)

    # Bloquea al paciente para que dos altas simultáneas no repitan el número
    Paciente.objects.select_for_update().get(pk=paciente.pk)
    ultimo = Consulta.objects.filter(paciente=paciente).aggregate(m=Max("numero"))["m"] or 0
    anterior = Consulta.objects.filter(paciente=paciente).order_by("-numero").first()

    nueva = Consulta.objects.create(
        nutricionista=paciente.nutricionista,
        paciente=paciente,
        numero=ultimo + 1,
        fecha=fecha,
        inicio=inicio,
        grupo_etario=grupo,
    )
    if anterior is not None:
        for copia in COPIAS_DESDE_ANTERIOR.values():
            copia(anterior, nueva)
    return nueva


@transaction.atomic
def terminar_consulta(consulta: Consulta) -> Consulta:
    """Marca la hora de fin y el estado `terminada`. Una terminada igual se puede corregir."""
    if consulta.estado == EstadoConsulta.TERMINADA:
        raise Conflicto("La consulta ya está terminada.", codigo="consulta_terminada")
    consulta.fin = timezone.now()
    consulta.estado = EstadoConsulta.TERMINADA
    consulta.save()
    return consulta


def actualizar_fecha(consulta: Consulta, fecha) -> None:
    """Corregir la fecha recalcula el grupo: el grupo es el de la fecha de la consulta."""
    consulta.fecha = fecha
    consulta.grupo_etario = calcular_grupo(consulta.paciente, fecha)
