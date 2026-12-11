"""Carga de los archivos de datos estándar (condiciones y exámenes).

Los comparten las migraciones de datos y las señales: reciben la clase del modelo, que en una
migración es la versión histórica. Los valores salen de `consultas/datos/*.csv`: son
provisionales hasta que la clienta responda P-07 (exámenes) y P-16 (enfermedades comunes).
"""

import csv
from decimal import Decimal
from pathlib import Path

DATOS = Path(__file__).resolve().parent / "datos"


def _filas(nombre: str):
    with open(DATOS / nombre, encoding="utf-8", newline="") as archivo:
        yield from csv.DictReader(archivo)


def cargar_condiciones_comunes(CondicionCatalogo) -> int:
    """Crea la lista común (sin nutricionista); no repite las que ya existen."""
    creadas = 0
    for fila in _filas("condiciones.csv"):
        existe = CondicionCatalogo.objects.filter(
            nutricionista__isnull=True, nombre__iexact=fila["nombre"], tipo=fila["tipo"]
        ).exists()
        if not existe:
            CondicionCatalogo.objects.create(
                nutricionista=None, nombre=fila["nombre"], tipo=fila["tipo"]
            )
            creadas += 1
    return creadas


def _decimal(texto: str):
    return Decimal(texto) if texto != "" else None


def cargar_examenes_estandar(ExamenCatalogo, nutricionista) -> int:
    """Crea los exámenes estándar del espacio; no repite los que ya existen."""
    creados = 0
    for fila in _filas("examenes_estandar.csv"):
        if ExamenCatalogo.objects.filter(
            nutricionista=nutricionista, nombre__iexact=fila["nombre"]
        ).exists():
            continue
        referencia_min = _decimal(fila["referencia_min"])
        referencia_max = _decimal(fila["referencia_max"])
        ExamenCatalogo.objects.create(
            nutricionista=nutricionista,
            clave=fila["clave"],
            nombre=fila["nombre"],
            unidad=fila["unidad"],
            referencia_min=referencia_min,
            referencia_max=referencia_max,
            categoria=fila["categoria"],
            tipo_resultado=fila["tipo_resultado"],
            referencia_provisional=referencia_min is not None or referencia_max is not None,
        )
        creados += 1
    return creados
