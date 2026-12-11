"""Mediciones básicas: IMC, diferencias, riesgo cardiometabólico, complexión y peso ideal (FR-023).

Funciones puras: no leen la base de datos. Todo resultado es `{valor, unidad}` o
`{valor: None, motivo}`, y nunca se inventa un número cuando falta un dato (constitución III).

Lo que ya es estándar (IMC, diferencias, razones) está resuelto. Lo que depende de tablas que la
clienta enviará (P-03) es **provisional** y lo dice en su respuesta: clasificación del IMC (puntos
de corte de la OMS), riesgo por cintura (OMS), complexión (índice de Grant) y peso ideal por IMC.
Las clasificaciones salen de CSV editables en `nutricion/datos/`. El peso ideal por percentiles de
Frisancho queda `pendiente_definicion` hasta recibir sus tablas.
"""

import csv
from decimal import ROUND_HALF_UP, Decimal
from functools import cache
from pathlib import Path

DATOS = Path(__file__).resolve().parent.parent / "datos"
PROVISIONAL = True  # P-03
PENDIENTE = "P-03"

# IMC objetivo del método «IMC» de peso ideal: punto medio del rango normal (provisional).
IMC_IDEAL = Decimal("22.5")
# Porcentaje de grasa ideal por sexo para el método «grasa ideal» (provisional, P-17).
GRASA_IDEAL = {"femenino": Decimal("25"), "masculino": Decimal("15")}

METODOS_PESO_IDEAL = ("imc", "grasa_ideal", "frisancho")


def _d(valor) -> Decimal | None:
    return None if valor is None else Decimal(str(valor))


def redondear(valor: Decimal, decimales: int = 1) -> Decimal:
    return valor.quantize(Decimal(1).scaleb(-decimales), rounding=ROUND_HALF_UP)


def sin_dato(motivo: str) -> dict:
    return {"valor": None, "motivo": motivo}


def con_valor(valor: Decimal, unidad: str, decimales: int = 1, **extra) -> dict:
    return {"valor": redondear(valor, decimales), "unidad": unidad, **extra}


def _faltan(**datos) -> str | None:
    for nombre, valor in datos.items():
        if valor is None:
            return f"falta_{nombre}"
    return None


@cache
def _tabla_imc() -> tuple[tuple[Decimal, str], ...]:
    with open(DATOS / "clasificacion_imc.csv", encoding="utf-8", newline="") as archivo:
        filas = [(Decimal(f["minimo"]), f["clasificacion"]) for f in csv.DictReader(archivo)]
    return tuple(sorted(filas))


def clasificar_imc(imc: Decimal) -> str:
    clase = _tabla_imc()[0][1]
    for minimo, nombre in _tabla_imc():
        if imc >= minimo:
            clase = nombre
    return clase


def imc(peso_kg, talla_cm) -> dict:
    """IMC = peso (kg) / talla (m)². La talla se convierte a metros aquí y solo aquí."""
    falta = _faltan(peso=peso_kg, talla=talla_cm)
    if falta:
        return sin_dato(falta)
    metros = _d(talla_cm) / 100
    valor = _d(peso_kg) / (metros * metros)
    return con_valor(
        valor,
        "kg/m²",
        clasificacion=clasificar_imc(redondear(valor)),
        provisional=PROVISIONAL,
        pendiente=PENDIENTE,
    )


def diferencia_peso_usual(peso_actual, peso_usual) -> dict:
    """Peso actual menos peso usual (kg)."""
    falta = _faltan(peso=peso_actual, peso_usual=peso_usual)
    return sin_dato(falta) if falta else con_valor(_d(peso_actual) - _d(peso_usual), "kg")


def variacion_peso(peso_actual, peso_inicial) -> dict:
    """Variación = peso actual menos el peso de la primera consulta (kg)."""
    falta = _faltan(peso=peso_actual, peso_inicial=peso_inicial)
    return sin_dato(falta) if falta else con_valor(_d(peso_actual) - _d(peso_inicial), "kg")


def amplitud(peso_maximo, peso_minimo) -> dict:
    """Amplitud = peso máximo menos peso mínimo (kg)."""
    falta = _faltan(peso_maximo=peso_maximo, peso_minimo=peso_minimo)
    if falta:
        return sin_dato(falta)
    return con_valor(_d(peso_maximo) - _d(peso_minimo), "kg")


def cintura_talla(cintura_cm, talla_cm) -> dict:
    """Razón cintura/talla; un valor de 0,5 o más indica riesgo (OMS/NICE, provisional)."""
    falta = _faltan(cintura=cintura_cm, talla=talla_cm)
    if falta:
        return sin_dato(falta)
    valor = _d(cintura_cm) / _d(talla_cm)
    riesgo = "aumentado" if valor >= Decimal("0.5") else "sin riesgo"
    return con_valor(valor, "", 2, riesgo=riesgo, provisional=PROVISIONAL, pendiente=PENDIENTE)


def cintura_cadera(cintura_cm, cadera_cm, sexo) -> dict:
    """Razón cintura/cadera; corte de riesgo: 0,85 mujeres y 0,90 hombres (OMS, provisional)."""
    falta = _faltan(cintura=cintura_cm, cadera=cadera_cm)
    if falta:
        return sin_dato(falta)
    valor = _d(cintura_cm) / _d(cadera_cm)
    corte = {"femenino": Decimal("0.85"), "masculino": Decimal("0.90")}.get(sexo)
    riesgo = None if corte is None else ("aumentado" if valor > corte else "sin riesgo")
    return con_valor(valor, "", 2, riesgo=riesgo, provisional=PROVISIONAL, pendiente=PENDIENTE)


def riesgo_por_cintura(cintura_cm, sexo) -> dict:
    """Riesgo cardiometabólico por cintura (OMS): mujeres 80 y 88 cm, hombres 94 y 102 cm."""
    if cintura_cm is None:
        return sin_dato("falta_cintura")
    if sexo not in ("femenino", "masculino"):
        return sin_dato("falta_sexo")
    aumentado, alto = (80, 88) if sexo == "femenino" else (94, 102)
    valor = _d(cintura_cm)
    nivel = "alto" if valor >= alto else "aumentado" if valor >= aumentado else "bajo"
    return con_valor(valor, "cm", 1, riesgo=nivel, provisional=PROVISIONAL, pendiente=PENDIENTE)


def complexion(talla_cm, muneca_cm, sexo) -> dict:
    """Índice de Grant: talla / circunferencia de la muñeca (provisional, P-03)."""
    falta = _faltan(talla=talla_cm, muneca=muneca_cm)
    if falta:
        return sin_dato(falta)
    if sexo not in ("femenino", "masculino"):
        return sin_dato("falta_sexo")
    r = _d(talla_cm) / _d(muneca_cm)
    pequena, grande = (
        (Decimal("11"), Decimal("10.1"))
        if sexo == "femenino"
        else (
            Decimal("10.4"),
            Decimal("9.6"),
        )
    )
    nombre = "pequeña" if r > pequena else "grande" if r < grande else "mediana"
    return con_valor(r, "", 2, complexion=nombre, provisional=PROVISIONAL, pendiente=PENDIENTE)


def peso_ideal(metodo, talla_cm, sexo, porcentaje_grasa=None, peso_actual=None) -> dict:
    """Peso ideal (kg) por el método elegido; siempre trae la diferencia con el peso actual."""
    if metodo not in METODOS_PESO_IDEAL:
        return sin_dato("elige_un_metodo")
    if metodo == "frisancho":
        return sin_dato("pendiente_definicion")  # tablas de percentiles: P-03
    if talla_cm is None:
        return sin_dato("falta_talla")
    if metodo == "imc":
        metros = _d(talla_cm) / 100
        ideal = IMC_IDEAL * metros * metros
    else:
        if sexo not in GRASA_IDEAL:
            return sin_dato("falta_sexo")
        if peso_actual is None or porcentaje_grasa is None:
            return sin_dato("falta_peso" if peso_actual is None else "falta_porcentaje_grasa")
        magro = _d(peso_actual) * (1 - _d(porcentaje_grasa) / 100)
        ideal = magro / (1 - GRASA_IDEAL[sexo] / 100)
    resultado = con_valor(ideal, "kg", provisional=PROVISIONAL, pendiente=PENDIENTE)
    if peso_actual is not None:
        resultado["diferencia_kg"] = redondear(_d(peso_actual) - ideal)
    return resultado
