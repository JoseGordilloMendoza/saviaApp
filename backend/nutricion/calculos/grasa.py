"""Porcentaje de grasa estimado (FR-023): RFM, índice antropométrico y promedio.

RFM (Relative Fat Mass, Woolcott y Bergman, 2018): 64 − 20 × (talla / cintura) en hombres y
76 − 20 × (talla / cintura) en mujeres. La fórmula del índice antropométrico y la escala de
clasificación por sexo (P-03, P-17) llegan de la clienta: hasta entonces el índice responde
`pendiente_definicion`, el promedio usa los métodos disponibles y la escala sale de
`nutricion/datos/escala_grasa.csv`, que es **provisional** y editable.
"""

import csv
from decimal import Decimal
from functools import cache
from pathlib import Path

from .antropometria import PENDIENTE, PROVISIONAL, con_valor, sin_dato

DATOS = Path(__file__).resolve().parent.parent / "datos"
_BASE_RFM = {"masculino": Decimal("64"), "femenino": Decimal("76")}


@cache
def escala(sexo: str) -> tuple[dict, ...]:
    """Escala completa del sexo, de menor a mayor: bajo, atleta, fitness... muy alto."""
    with open(DATOS / "escala_grasa.csv", encoding="utf-8", newline="") as archivo:
        return tuple(
            {
                "clasificacion": f["clasificacion"],
                "minimo": Decimal(f["minimo"]),
                "maximo": Decimal(f["maximo"]),
            }
            for f in csv.DictReader(archivo)
            if f["sexo"] == sexo
        )


def clasificar(porcentaje: Decimal, sexo) -> str | None:
    if sexo not in _BASE_RFM:
        return None
    for tramo in escala(sexo):
        if tramo["minimo"] <= porcentaje < tramo["maximo"]:
            return tramo["clasificacion"]
    return escala(sexo)[-1]["clasificacion"]


def rfm(talla_cm, cintura_cm, sexo) -> dict:
    if talla_cm is None:
        return sin_dato("falta_talla")
    if cintura_cm is None:
        return sin_dato("falta_cintura")
    if sexo not in _BASE_RFM:
        return sin_dato("falta_sexo")
    valor = _BASE_RFM[sexo] - 20 * (Decimal(str(talla_cm)) / Decimal(str(cintura_cm)))
    return con_valor(valor, "%")


def indice_antropometrico() -> dict:
    return sin_dato("pendiente_definicion")  # fórmula que enviará la clienta (P-03)


def porcentaje_grasa(talla_cm, cintura_cm, sexo) -> dict:
    """Los tres métodos de FR-023 y su promedio, con clasificación y la escala completa."""
    metodo_rfm = rfm(talla_cm, cintura_cm, sexo)
    indice = indice_antropometrico()
    disponibles = [m["valor"] for m in (metodo_rfm, indice) if m["valor"] is not None]
    if disponibles:
        promedio = con_valor(sum(disponibles) / len(disponibles), "%")
        clase = clasificar(promedio["valor"], sexo)
    else:
        promedio = sin_dato(metodo_rfm.get("motivo", "pendiente_definicion"))
        clase = None
    return {
        "rfm": metodo_rfm,
        "indice_antropometrico": indice,
        "promedio": promedio,
        "clasificacion": clase,
        "escala": [
            {"clasificacion": t["clasificacion"], "minimo": t["minimo"], "maximo": t["maximo"]}
            for t in escala(sexo)
        ]
        if sexo in _BASE_RFM
        else [],
        "provisional": PROVISIONAL,
        "pendiente": PENDIENTE + ", P-17",
    }
