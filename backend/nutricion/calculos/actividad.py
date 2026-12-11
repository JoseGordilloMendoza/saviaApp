"""Actividad física: suma de horas del día y factor por nivel y sexo (FR-021).

Pura: no lee la base de datos. Los factores y los METs salen de archivos CSV editables
(`nutricion/datos/`), que son **provisionales** hasta que la clienta responda P-03 (factores de
actividad por sexo de la OMS y tabla de METs). Para cambiarlos basta editar el CSV y poner
`PROVISIONAL = False`.
"""

import csv
from decimal import Decimal
from functools import cache
from pathlib import Path

DATOS = Path(__file__).resolve().parent.parent / "datos"
PROVISIONAL = True  # P-03
HORAS_DEL_DIA = Decimal("24")
PASO_HORAS = Decimal("0.5")


@cache
def niveles() -> tuple[dict, ...]:
    """Seis niveles de FR-021 con su descripción y factor por sexo."""
    with open(DATOS / "factores_actividad.csv", encoding="utf-8", newline="") as archivo:
        return tuple(
            {
                "nivel": fila["nivel"],
                "nombre": fila["nombre"],
                "descripcion": fila["descripcion"],
                "factor_femenino": Decimal(fila["factor_femenino"]),
                "factor_masculino": Decimal(fila["factor_masculino"]),
            }
            for fila in csv.DictReader(archivo)
        )


@cache
def mets() -> tuple[dict, ...]:
    with open(DATOS / "mets.csv", encoding="utf-8", newline="") as archivo:
        return tuple(
            {"actividad": fila["actividad"], "met": Decimal(fila["met"])}
            for fila in csv.DictReader(archivo)
        )


def es_multiplo_de_media_hora(horas) -> bool:
    return Decimal(str(horas)) % PASO_HORAS == 0


def suma_horas(actividades) -> Decimal:
    """Suma de las horas de las actividades `{tipo, horas}`."""
    return sum((Decimal(str(a["horas"])) for a in actividades), Decimal("0"))


def balance_de_horas(actividades) -> dict:
    """Horas sumadas y cuánto falta o sobra para completar las 24 del día."""
    total = suma_horas(actividades)
    return {
        "suma_horas": total,
        "faltan_horas": max(HORAS_DEL_DIA - total, Decimal("0")),
        "sobran_horas": max(total - HORAS_DEL_DIA, Decimal("0")),
    }


def factor(nivel: str | None, sexo: str | None) -> dict:
    """Factor del nivel para el sexo, con el aviso de que sigue provisional."""
    if not nivel:
        return {"valor": None, "motivo": "falta_nivel"}
    if sexo not in ("femenino", "masculino"):
        return {"valor": None, "motivo": "falta_sexo"}
    for fila in niveles():
        if fila["nivel"] == nivel:
            return {
                "valor": fila[f"factor_{sexo}"],
                "unidad": "",
                "provisional": PROVISIONAL,
            }
    return {"valor": None, "motivo": "nivel_desconocido"}
