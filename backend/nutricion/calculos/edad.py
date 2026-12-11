"""Edad en años y meses y grupo etario del paciente (FR-052).

Funciones puras: no leen la base de datos ni la hora del sistema. Fuente de los grupos:
FR-052 de la especificación (grupos confirmados por la clienta; "infante" llega a menos de 5
años y "niño" empieza a los 5, respuesta a P-01).

Propuesta por validar: una paciente marcada como gestante o que da de lactar queda en ese
grupo a cualquier edad, porque FR-052 lo define según indique la nutricionista.
"""

import calendar
from datetime import date
from enum import StrEnum


class GrupoEtario(StrEnum):
    BEBE_MENOR = "bebe_menor"
    BEBE_MAYOR = "bebe_mayor"
    INFANTE = "infante"
    NINO = "nino"
    ADOLESCENTE = "adolescente"
    ADULTO = "adulto"
    ADULTO_MAYOR = "adulto_mayor"
    GESTANTE_LACTANTE = "gestante_lactante"


ETIQUETAS_GRUPO = {
    GrupoEtario.BEBE_MENOR: "Bebé menor (0 a 11 meses)",
    GrupoEtario.BEBE_MAYOR: "Bebé mayor (1 año a 2 años 11 meses)",
    GrupoEtario.INFANTE: "Infante (3 años a 4 años 11 meses)",
    GrupoEtario.NINO: "Niño (5 a 11 años 11 meses)",
    GrupoEtario.ADOLESCENTE: "Adolescente (12 a 17 años 11 meses)",
    GrupoEtario.ADULTO: "Adulto (18 a 59 años 11 meses)",
    GrupoEtario.ADULTO_MAYOR: "Adulto mayor (60 años o más)",
    GrupoEtario.GESTANTE_LACTANTE: "Gestante o mujer que da de lactar",
}

# (meses cumplidos desde los cuales empieza el grupo, grupo), de mayor a menor
_LIMITES_EN_MESES = (
    (60 * 12, GrupoEtario.ADULTO_MAYOR),
    (18 * 12, GrupoEtario.ADULTO),
    (12 * 12, GrupoEtario.ADOLESCENTE),
    (5 * 12, GrupoEtario.NINO),
    (3 * 12, GrupoEtario.INFANTE),
    (12, GrupoEtario.BEBE_MAYOR),
    (0, GrupoEtario.BEBE_MENOR),
)


def _sumar_meses(fecha: date, meses: int) -> date:
    """Suma meses sin salirse del mes: 31 de enero + 1 mes = fin de febrero."""
    indice = fecha.year * 12 + (fecha.month - 1) + meses
    anio, mes = divmod(indice, 12)
    mes += 1
    return date(anio, mes, min(fecha.day, calendar.monthrange(anio, mes)[1]))


def meses_cumplidos(fecha_nacimiento: date, fecha: date) -> int:
    """Meses completos entre el nacimiento y la fecha (FR-052).

    Raises:
        ValueError: si la fecha es anterior al nacimiento.
    """
    if fecha < fecha_nacimiento:
        raise ValueError("La fecha es anterior al nacimiento.")
    meses = (fecha.year - fecha_nacimiento.year) * 12 + (fecha.month - fecha_nacimiento.month)
    if _sumar_meses(fecha_nacimiento, meses) > fecha:
        meses -= 1
    return meses


def edad_en_anios_y_meses(fecha_nacimiento: date, fecha: date) -> tuple[int, int]:
    """Edad como `(años, meses)` cumplidos en la fecha dada."""
    return divmod(meses_cumplidos(fecha_nacimiento, fecha), 12)


def grupo_etario(
    fecha_nacimiento: date,
    fecha: date,
    *,
    gestante: bool = False,
    lactancia: bool = False,
) -> GrupoEtario:
    """Grupo etario del paciente en la fecha de la consulta (FR-052)."""
    if gestante or lactancia:
        return GrupoEtario.GESTANTE_LACTANTE
    meses = meses_cumplidos(fecha_nacimiento, fecha)
    for desde, grupo in _LIMITES_EN_MESES:
        if meses >= desde:
            return grupo
    return GrupoEtario.BEBE_MENOR  # inalcanzable: el último límite es 0
