"""Lista de compras en peso bruto (FR-040, RF-11).

Cada línea es un alimento del plan con su peso neto (lo que se come). Se agrupan por alimento
crudo: un alimento cocido pasa a crudo con el factor de corrección (crudo = cocido ÷ factor) y el
peso neto pasa a bruto, tal como se compra, con el rendimiento (bruto = neto × 100 ÷ rendimiento).
Si falta el factor o el rendimiento no se inventa nada: se marca «sin factor de conversión» o
«sin rendimiento». Los factores y rendimientos de la tabla de dosificación llegan con la respuesta
de la clienta (P-08); mientras tanto se usan los que tenga cada alimento.
"""

from collections import OrderedDict
from decimal import ROUND_HALF_UP, Decimal

PROVISIONAL = True  # P-08
PENDIENTE = "P-08"
SIN_FACTOR = "sin factor de conversión"


def _g(valor: Decimal) -> dict:
    return {"valor": float(valor.quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)), "unidad": "g"}


def _positivo(valor) -> Decimal | None:
    if valor is None:
        return None
    valor = Decimal(str(valor))
    return valor if valor > 0 else None


def agrupar(lineas) -> list[dict]:
    """`lineas`: dicts con `clave`, `nombre`, `estado` (crudo|cocido), `neto_g`, `factor` y
    `rendimiento` (ambos opcionales). Devuelve una fila por alimento, en orden de aparición."""
    grupos: OrderedDict[tuple, dict] = OrderedDict()
    for linea in lineas:
        neto = Decimal(str(linea["neto_g"]))
        factor = _positivo(linea.get("factor"))
        cocido = linea["estado"] == "cocido"
        if cocido and factor is None:
            # no se puede llevar a crudo: se lista aparte, en cocido, y se avisa
            clave = (linea["clave"], "cocido_sin_factor")
            grupo = grupos.setdefault(
                clave,
                {
                    "nombre": linea["nombre"],
                    "estado": "cocido",
                    "neto": Decimal(0),
                    "crudo": None,
                    "rendimiento": None,
                    "sin_factor": True,
                },
            )
            grupo["neto"] += neto
            continue
        crudo = neto / factor if cocido else neto
        clave = (linea["clave"], "crudo")
        grupo = grupos.setdefault(
            clave,
            {
                "nombre": linea["nombre"],
                "estado": "crudo",
                "neto": Decimal(0),
                "crudo": Decimal(0),
                "rendimiento": _positivo(linea.get("rendimiento")),
                "sin_factor": False,
            },
        )
        grupo["neto"] += neto
        grupo["crudo"] += crudo

    filas = []
    for grupo in grupos.values():
        if grupo["sin_factor"]:
            filas.append(
                {
                    "nombre": grupo["nombre"],
                    "estado": "cocido",
                    "cantidad": _g(grupo["neto"]),
                    "bruto": {"valor": None, "motivo": "sin_factor"},
                    "aviso": SIN_FACTOR,
                }
            )
            continue
        rendimiento = grupo["rendimiento"]
        bruto = (
            {"valor": None, "motivo": "sin_rendimiento"}
            if rendimiento is None
            else _g(grupo["crudo"] * 100 / rendimiento)
        )
        filas.append(
            {
                "nombre": grupo["nombre"],
                "estado": "crudo",
                "cantidad": _g(grupo["crudo"]),
                "bruto": bruto,
                "aviso": None if rendimiento is not None else "sin rendimiento",
            }
        )
    return filas
