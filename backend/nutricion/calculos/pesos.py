"""Peso neto, crudo y cocido de un ítem del plan y su medida casera (FR-036, FR-040).

Los nutrientes se calculan siempre sobre el **peso neto** (lo que se come). Con el factor de
corrección: peso cocido = peso crudo × factor. Si falta el factor o la medida, se dice «sin factor»
o «sin medida»; nunca se inventa un número (constitución III). El factor propio de la nutricionista
prevalece sobre el de la base común (FR-054).
"""

from decimal import ROUND_HALF_UP, Decimal

CUARTO = Decimal("0.25")


def _g(valor: Decimal) -> float:
    return float(valor.quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))


def fraccion_de_medida(cantidad: Decimal) -> float:
    """Redondea la cantidad de medidas a cuartos (1/4, 1/2, 3/4...), como se sirven."""
    return float((cantidad / CUARTO).quantize(Decimal(1), rounding=ROUND_HALF_UP) * CUARTO)


def factor_aplicable(alimento, factores_propios: dict) -> Decimal | None:
    """Factor del propio alimento o, si es cocido, el de su equivalente crudo."""
    for candidato in (alimento, getattr(alimento, "crudo_equivalente", None)):
        if candidato is None:
            continue
        propio = factores_propios.get(candidato.pk)
        if propio is not None:
            return Decimal(str(propio))
        if candidato.factor_correccion is not None:
            return Decimal(str(candidato.factor_correccion))
    return None


def pesos_de_item(alimento, neto_g, factores_propios: dict, equivalencias) -> dict:
    """`neto`, `crudo`, `cocido` y `medidas` (`[{medida, cantidad}]`) del ítem."""
    neto = Decimal(str(neto_g))
    factor = factor_aplicable(alimento, factores_propios)
    sin_factor = {"valor": None, "motivo": "sin_factor"}
    if alimento.estado == "crudo":
        crudo = {"valor": _g(neto), "unidad": "g"}
        cocido = sin_factor if factor is None else {"valor": _g(neto * factor), "unidad": "g"}
    else:
        cocido = {"valor": _g(neto), "unidad": "g"}
        crudo = sin_factor if factor is None else {"valor": _g(neto / factor), "unidad": "g"}
    medidas = [
        {"medida": nombre, "cantidad": fraccion_de_medida(neto / Decimal(str(gramos)))}
        for nombre, gramos in equivalencias
    ]
    return {
        "neto": {"valor": _g(neto), "unidad": "g"},
        "crudo": crudo,
        "cocido": cocido,
        "medidas": medidas,
        "medida_casera": medidas[0] if medidas else {"valor": None, "motivo": "sin_medida"},
    }


def peso_bruto(neto_g, porcentaje_rendimiento) -> dict:
    """Peso bruto (como se compra) = neto ÷ rendimiento; el rendimiento es 0-100 %."""
    if porcentaje_rendimiento is None:
        return {"valor": None, "motivo": "sin_rendimiento"}
    bruto = Decimal(str(neto_g)) / (Decimal(str(porcentaje_rendimiento)) / 100)
    return {"valor": _g(bruto), "unidad": "g"}
