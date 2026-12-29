"""Borrador automático del diagnóstico PES, solo para adultos (FR-034).

Formato PES: Problema, Etiología y Signos y síntomas. Es un **borrador editable** que la
nutricionista revisa y confirma; no es un diagnóstico (FR-034: la IA no emite diagnósticos). Las
reglas definitivas llegan con la respuesta de la clienta (P-09): mientras tanto se usa una regla
mínima y sin inventar causas, basada solo en la clasificación del IMC y el riesgo de la cintura que
ya se calculan. Si no hay datos suficientes, no se propone nada.
"""

PROVISIONAL = True  # P-09
PENDIENTE = "P-09"

_PROBLEMAS = {
    "Bajo peso": "Peso bajo para la talla",
    "Sobrepeso": "Exceso de peso (sobrepeso)",
    "Obesidad grado I": "Exceso de peso (obesidad grado I)",
    "Obesidad grado II": "Exceso de peso (obesidad grado II)",
    "Obesidad grado III": "Exceso de peso (obesidad grado III)",
}


def _numero(valor) -> str:
    """El número como se escribe en el Perú: con coma decimal y sin ceros de más."""
    return f"{float(valor):g}".replace(".", ",")


def borrador(*, adulto: bool, imc: dict | None, cintura: dict | None) -> dict:
    """Borrador `{disponible, problema, etiologia, signos_sintomas}` o el motivo de no ofrecerlo."""
    base = {"provisional": PROVISIONAL, "pendiente": PENDIENTE}
    if not adulto:
        return {**base, "disponible": False, "motivo": "solo_adultos"}
    clasificacion = (imc or {}).get("clasificacion")
    if not imc or imc.get("valor") is None or clasificacion is None:
        return {**base, "disponible": False, "motivo": "faltan_datos"}
    problema = _PROBLEMAS.get(clasificacion)
    if problema is None:
        return {**base, "disponible": False, "motivo": "sin_hallazgos"}
    signos = [f"IMC de {_numero(imc['valor'])} kg/m² ({clasificacion.lower()})"]
    if cintura and cintura.get("riesgo") in ("aumentado", "alto"):
        signos.append(
            f"cintura de {_numero(cintura['valor'])} cm "
            f"con riesgo cardiometabólico {cintura['riesgo']}"
        )
    return {
        **base,
        "disponible": True,
        "problema": problema,
        "etiologia": "",  # la causa la define la nutricionista con la historia del paciente
        "signos_sintomas": "; ".join(signos),
    }
