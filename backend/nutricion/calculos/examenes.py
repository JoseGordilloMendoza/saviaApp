"""Estado de un resultado de examen frente a su referencia (FR-055)."""

from decimal import Decimal


def estado_valor(valor, referencia_min, referencia_max) -> str | None:
    """`bajo`, `normal` o `alto`; `None` si no hay valor ni ningún límite de referencia."""
    if valor is None or (referencia_min is None and referencia_max is None):
        return None
    valor = Decimal(str(valor))
    if referencia_min is not None and valor < Decimal(str(referencia_min)):
        return "bajo"
    if referencia_max is not None and valor > Decimal(str(referencia_max)):
        return "alto"
    return "normal"


def estados_curva(valores: dict | None, referencia_min, referencia_max) -> dict:
    """Estado por minuto de una curva `{minuto: valor}`; los minutos sin valor quedan en `None`."""
    return {
        minuto: estado_valor(valor, referencia_min, referencia_max)
        for minuto, valor in (valores or {}).items()
    }
