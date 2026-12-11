"""Nutrientes de un alimento según su cantidad, de una receta y porcentaje de energía.

Pura: recibe objetos con los valores por 100 g. Un nutriente nulo (no disponible) deja el total
como «no disponible»; nunca se suma como cero (FR-039, constitución III).

Factores de Atwater (FAO/OMS): proteínas 4 kcal/g, carbohidratos 4 kcal/g, grasas 9 kcal/g.
"""

from decimal import ROUND_HALF_UP, Decimal

NUTRIENTES = {
    "energia_kcal": "kcal",
    "proteinas_g": "g",
    "carbohidratos_g": "g",
    "grasas_g": "g",
    "fibra_g": "g",
}
ATWATER = {"proteinas_g": Decimal(4), "carbohidratos_g": Decimal(4), "grasas_g": Decimal(9)}


def _redondear(valor: Decimal, decimales=1) -> Decimal:
    return valor.quantize(Decimal(1).scaleb(-decimales), rounding=ROUND_HALF_UP)


def por_cantidad(alimento, cantidad_g) -> dict[str, Decimal | None]:
    """Nutrientes = cantidad (g) × valor por 100 g ÷ 100; sin redondear (se redondea al mostrar)."""
    cantidad = Decimal(str(cantidad_g))
    resultado = {}
    for clave in NUTRIENTES:
        base = getattr(alimento, clave)
        resultado[clave] = None if base is None else Decimal(str(base)) * cantidad / 100
    return resultado


def sumar(listas) -> dict[str, Decimal | None]:
    """Suma nutriente a nutriente; si algún aporte no está disponible, el total tampoco."""
    total: dict[str, Decimal | None] = {clave: Decimal(0) for clave in NUTRIENTES}
    for aporte in listas:
        for clave in NUTRIENTES:
            if total[clave] is None or aporte[clave] is None:
                total[clave] = None
            else:
                total[clave] += aporte[clave]
    return total


def dividir(total: dict[str, Decimal | None], partes: int) -> dict[str, Decimal | None]:
    return {k: None if v is None else v / partes for k, v in total.items()}


def porcentaje_energia(nutrientes) -> dict[str, Decimal | None]:
    """% de la energía que aporta cada macronutriente; nulo si falta alguno de los tres."""
    if any(nutrientes[c] is None for c in ATWATER):
        return {c: None for c in ATWATER}
    kcal = {c: nutrientes[c] * f for c, f in ATWATER.items()}
    suma = sum(kcal.values())
    if suma == 0:
        return {c: None for c in ATWATER}
    return {c: kcal[c] / suma * 100 for c in ATWATER}


def a_respuesta(nutrientes) -> dict:
    """`{valor, unidad}` o `{valor: None, motivo: "no_disponible"}` por nutriente (como float)."""
    salida = {}
    for clave, unidad in NUTRIENTES.items():
        valor = nutrientes[clave]
        salida[clave] = (
            {"valor": None, "motivo": "no_disponible"}
            if valor is None
            else {"valor": float(_redondear(valor)), "unidad": unidad}
        )
    return salida


def porcentajes_a_respuesta(porcentajes) -> dict:
    return {
        c: {"valor": None, "motivo": "no_disponible"}
        if v is None
        else {"valor": float(_redondear(v)), "unidad": "%"}
        for c, v in porcentajes.items()
    }
