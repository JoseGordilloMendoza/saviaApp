"""Adecuación de la dieta frente al requerimiento y semáforo de cinco colores (FR-037).

Adecuación (%) = lo que aporta la dieta ÷ requerimiento × 100. El rango objetivo, verde, es de 90 %
a 110 % inclusive y no se puede cambiar. Cada nutricionista elige el límite inferior (entre gris y
amarillo, por debajo de 90 %) y el superior (entre rojo suave y rojo intenso, por encima de
110 %); por defecto 80 % y 120 %.
"""

from decimal import ROUND_HALF_UP, Decimal

VERDE_DESDE = Decimal(90)
VERDE_HASTA = Decimal(110)
LIMITE_INFERIOR = Decimal(80)
LIMITE_SUPERIOR = Decimal(120)

COLORES = ("gris", "amarillo", "verde", "rojo_suave", "rojo_intenso")
NUTRIENTES = ("energia_kcal", "proteinas_g", "carbohidratos_g", "grasas_g")


def limites_validos(inferior, superior) -> str | None:
    """Texto del error si los límites no respetan el rango verde fijo; `None` si están bien."""
    inferior, superior = Decimal(str(inferior)), Decimal(str(superior))
    if not 0 < inferior < VERDE_DESDE:
        return "El límite inferior debe ser mayor que 0 y menor que 90 %."
    if not superior > VERDE_HASTA:
        return "El límite superior debe ser mayor que 110 %."
    return None


def color(porcentaje, inferior=LIMITE_INFERIOR, superior=LIMITE_SUPERIOR) -> str:
    p = Decimal(str(porcentaje))
    inferior, superior = Decimal(str(inferior)), Decimal(str(superior))
    if p < inferior:
        return "gris"
    if p < VERDE_DESDE:
        return "amarillo"
    if p <= VERDE_HASTA:
        return "verde"
    if p <= superior:
        return "rojo_suave"
    return "rojo_intenso"


def adecuacion(aporte, requerimiento, inferior=LIMITE_INFERIOR, superior=LIMITE_SUPERIOR) -> dict:
    """`{valor, unidad, color}` o `{valor: None, motivo}`; sin requerimiento no hay adecuación."""
    if requerimiento is None or Decimal(str(requerimiento)) <= 0:
        return {"valor": None, "motivo": "sin_requerimiento"}
    if aporte is None:
        return {"valor": None, "motivo": "no_disponible"}
    p = Decimal(str(aporte)) / Decimal(str(requerimiento)) * 100
    return {
        "valor": float(p.quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)),
        "unidad": "%",
        "color": color(p, inferior, superior),
    }
