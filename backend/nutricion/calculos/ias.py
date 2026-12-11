"""Índice de Alimentación Saludable (IAS) a partir de la frecuencia de consumo (FR-059).

Las reglas (puntos por frecuencia, filas que cuentan, puntaje máximo y categorías) las define la
clienta (P-02) y viven en `nutricion/datos/ias_reglas.json`. Mientras `definido` sea falso se
responde `pendiente_definicion`: nunca se inventa un puntaje (constitución III). El puntaje se
redondea al entero hacia arriba en la mitad: 50,5 → 51 y 79,5 → 80.
"""

import json
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

PROVISIONAL = True  # P-02
PENDIENTE = "P-02"
REGLAS = json.loads(
    (Path(__file__).resolve().parent.parent / "datos" / "ias_reglas.json").read_text(
        encoding="utf-8"
    )
)


def redondear(valor) -> int:
    return int(Decimal(str(valor)).quantize(Decimal(1), rounding=ROUND_HALF_UP))


def categoria(puntaje: int, categorias: list[dict]) -> str | None:
    """La categoría con el `desde` más alto que no pase del puntaje."""
    elegida = None
    for cat in sorted(categorias, key=lambda c: c["desde"]):
        if puntaje >= cat["desde"]:
            elegida = cat["nombre"]
    return elegida


def calcular(respuestas: dict, reglas: dict | None = None) -> dict:
    reglas = REGLAS if reglas is None else reglas
    if not reglas.get("definido"):
        return {"valor": None, "motivo": "pendiente_definicion", "pendiente": PENDIENTE}
    puntos = reglas["puntos_por_frecuencia"]
    filas = reglas["filas_ias"]
    faltan = [f for f in filas if respuestas.get(f) not in puntos]
    if faltan:
        return {"valor": None, "motivo": "faltan_respuestas", "filas": faltan}
    suma = sum(Decimal(str(puntos[respuestas[f]])) for f in filas)
    maximo = Decimal(str(reglas["puntaje_maximo"]))
    puntaje = redondear(suma / maximo * 100)
    return {
        "valor": puntaje,
        "unidad": "puntos",
        "categoria": categoria(puntaje, reglas.get("categorias", [])),
    }
