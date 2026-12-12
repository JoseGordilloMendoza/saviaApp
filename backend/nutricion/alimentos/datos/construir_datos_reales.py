"""Genera los CSV de la base común real (TPCA 2023 y TAFERA 2016) desde la extracción en bruto.

Entrada (no se sube al repositorio, ver `.gitignore`): `datos-fuente/extraido/`
  - tpca_2023_alimentos_bruto.csv                  (Tabla Peruana de Composición, INS/CENAN)
  - tafera_2016_tabla1_bruto.csv                   (TAFERA, tabla I: medidas caseras)
  - tafera_2016_tabla2_factores_cocido_a_crudo.csv (TAFERA, tabla II: factores)

Salida, en esta misma carpeta:
  - tpca_2023_alimentos.csv            -> `python manage.py importar_alimentos`
  - tafera_2016_medidas.csv            -> `python manage.py importar_medidas`
  - revision/*.csv                     -> lo que NO se cargó solo y debe confirmar una persona

Regla de oro (constitución III): nunca se inventa un número. Lo que no tiene dato queda vacío
(«no disponible»), y una equivalencia en gramos solo se carga si el alimento de TAFERA coincide
con uno de TPCA por nombre **y** por composición; lo dudoso va a revisión.

Uso (solo biblioteca estándar): `python construir_datos_reales.py`
"""

import csv
import difflib
import re
import statistics
import unicodedata
from collections import defaultdict
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

AQUI = Path(__file__).resolve().parent
ORIGEN = AQUI.parents[3] / "datos-fuente" / "extraido"
REVISION = AQUI / "revision"

SIN_DATO = "•"
GRUPOS = {"MISCELANEOS": "Misceláneos"}
# Palabras del nombre que indican que el alimento ya está cocido o preparado con calor.
COCIDO = re.compile(
    r"\b(cocid[oa]s?|sancochad[oa]s?|hervid[oa]s?|frit[oa]s?|asad[oa]s?|hornead[oa]s?|"
    r"guisad[oa]s?|saltead[oa]s?|salteado|estofad[oa]s?|dorad[oa]s?|encebollad[oa]s?|"
    r"al vapor|a la parrilla|a la plancha)\b"
)
# Columnas de TPCA sin columna propia en `Alimento`: van a `otros_nutrientes`.
OTROS = [
    "energia_kj",
    "agua_g",
    "carbohidratos_totales_g",
    "carbohidratos_disponibles_g",
    "cenizas_g",
    "calcio_mg",
    "fosforo_mg",
    "zinc_mg",
    "hierro_mg",
    "sodio_mg",
    "potasio_mg",
    "caroteno_equiv_ug",
    "vitamina_a_equiv_ug",
    "tiamina_mg",
    "riboflavina_mg",
    "niacina_mg",
    "vitamina_c_mg",
    "acido_folico_ug",
]


def normalizar(texto: str) -> str:
    texto = unicodedata.normalize("NFD", texto.lower())
    texto = "".join(c for c in texto if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]", " ", texto)).strip()


def numero(texto):
    texto = (texto or "").replace(",", ".").strip()
    try:
        return float(texto)
    except ValueError:
        return None


def leer(nombre):
    with open(ORIGEN / nombre, encoding="utf-8-sig", newline="") as archivo:
        return list(csv.DictReader(archivo))


def escribir(ruta: Path, columnas, filas):
    ruta.parent.mkdir(parents=True, exist_ok=True)
    with open(ruta, "w", encoding="utf-8", newline="") as archivo:
        escritor = csv.DictWriter(archivo, fieldnames=columnas, extrasaction="ignore")
        escritor.writeheader()
        escritor.writerows(filas)


def dato(fila, columna):
    valor = (fila.get(columna) or "").strip()
    return "" if valor in ("", SIN_DATO) else valor


# --------------------------------------------------------------------------- TPCA
def construir_tpca():
    filas = []
    for r in leer("tpca_2023_alimentos_bruto.csv"):
        nombre = r["nombre"].strip()
        estado = "cocido" if COCIDO.search(normalizar(nombre)) else "crudo"
        disponibles = dato(r, "carbohidratos_disponibles_g")
        totales = dato(r, "carbohidratos_totales_g")
        grupo = r["grupo"].strip()
        fila = {
            "codigo": f"TPCA-{r['codigo'].strip()}",
            "nombre": nombre,
            "estado": estado,
            "grupo": GRUPOS.get(grupo, grupo.capitalize()),
            "energia_kcal": dato(r, "energia_kcal"),
            "proteinas_g": dato(r, "proteinas_g"),
            # Disponibles si existen; si no, los totales y se avisa que es aproximado.
            "carbohidratos_g": disponibles or totales,
            "carbohidratos_aproximados": "1" if (not disponibles and totales) else "0",
            "grasas_g": dato(r, "grasa_total_g"),
            "fibra_g": dato(r, "fibra_dietaria_g"),
            "porcentaje_rendimiento": "",
            "factor_correccion": "",
            "crudo_codigo": "",
        }
        for columna in OTROS:
            fila[f"otro_{columna}"] = dato(r, columna)
        filas.append(fila)

    # Cocido -> crudo: solo si al quitar la palabra de cocción queda exactamente el nombre de otro
    # alimento crudo del mismo grupo.
    por_nombre = defaultdict(list)
    for f in filas:
        por_nombre[normalizar(f["nombre"])].append(f)
    vinculados = 0
    for f in filas:
        if f["estado"] != "cocido":
            continue
        base = normalizar(COCIDO.sub(" ", f["nombre"]))
        candidatos = [c for c in por_nombre.get(base, []) if c["estado"] == "crudo"]
        if len(candidatos) == 1 and candidatos[0]["grupo"] == f["grupo"]:
            f["crudo_codigo"] = candidatos[0]["codigo"]
            vinculados += 1
    return filas, vinculados


# --------------------------------------------------------------------------- TAFERA
def _palabras(nombre):
    vacias = {"de", "del", "la", "el", "con", "sin", "en", "y", "o", "a", "al", "tipo"}
    return {t for t in nombre.split() if t not in vacias}


def similitud(a, b):
    razon = difflib.SequenceMatcher(None, a, b).ratio()
    ta, tb = _palabras(a), _palabras(b)
    return max(razon, len(ta & tb) / max(1, len(ta | tb)))


def _cerca(a, b, relativo, absoluto):
    return abs(a - b) <= max(absoluto, relativo * abs(b))


def por_100g(filas, columna):
    valores = []
    for r in filas:
        neto, x = numero(r["neto_g"]), numero(r[columna])
        if neto and neto >= 30 and x is not None:
            valores.append(x / neto * 100)
    return statistics.median(valores) if valores else None


def emparejar_tafera(tpca):
    """Para cada alimento de TAFERA busca el de TPCA: nombre parecido y composición compatible."""
    alimentos = defaultdict(list)
    for r in leer("tafera_2016_tabla1_bruto.csv"):
        alimentos[(r["codigo"].split("-")[0], r["alimento"].strip())].append(r)
    candidatos_tpca = [(f, normalizar(f["nombre"])) for f in tpca]

    resultado = {}
    for clave, filas in alimentos.items():
        nombre = normalizar(clave[1])
        e, p, g = (por_100g(filas, c) for c in ("energia_kcal", "proteinas_g", "grasa_total_g"))
        lista = []
        for f, n in candidatos_tpca:
            s = similitud(nombre, n)
            if s < 0.55:
                continue
            pruebas = []
            for valor, columna, rel, absol in (
                (e, "energia_kcal", 0.08, 8),
                (p, "proteinas_g", 0.15, 0.8),
                (g, "grasas_g", 0.20, 0.8),
            ):
                ref = numero(f[columna])
                if valor is not None and ref is not None:
                    pruebas.append(_cerca(valor, ref, rel, absol))
            lista.append((s, f, pruebas))
        lista.sort(key=lambda x: -x[0])
        buenos = [x for x in lista if x[2] and all(x[2])]
        estado, elegido = "sin_coincidencia", None
        if buenos:
            mejor = buenos[0]
            empatados = [x for x in buenos if x[0] >= mejor[0] - 1e-9]
            seguro = mejor[0] >= 0.85 and len(empatados) == 1
            estado, elegido = ("segura" if seguro else "sugerida"), mejor
        resultado[clave] = (estado, elegido, filas)
    return resultado


def limpiar_medida(texto):
    texto = re.sub(r"\s+", " ", texto.replace("*", "")).strip()
    return re.sub(r"^Ttaza\b", "Taza", texto)  # errata de la fuente


def medida_valida(texto):
    return (
        bool(texto)
        and not texto[0].islower()
        and not texto.startswith(("Agua de", "Jugo de"))  # es otro producto, no el alimento
        and "Trozo de parte superior" not in texto
        and len(texto) <= 100
    )


def _verificar_fila(r, alimento, gramos):
    """En TAFERA el nombre del alimento abarca varias filas y a veces mezcla productos distintos
    (p. ej. leche fresca y en polvo). Cada fila debe tener la energía que corresponde a sus gramos
    según el alimento de TPCA; si no, no se carga."""
    energia, referencia = numero(r["energia_kcal"]), numero(alimento["energia_kcal"])
    if energia is None or referencia is None:
        return "sin_energia_para_verificar"
    esperada = referencia * gramos / 100
    if abs(energia - esperada) > max(1.0, 0.12 * esperada):
        return "fila_no_coincide_con_la_composicion"
    return ""


def construir_medidas(tpca):
    emparejados = emparejar_tafera(tpca)
    cargables, revision = [], []
    for (_, alimento), (estado, elegido, filas) in emparejados.items():
        sugerido = elegido[1]["codigo"] if elegido else ""
        similar = f"{elegido[0]:.2f}" if elegido else ""
        for r in filas:
            medida = limpiar_medida(r["unidad_consumo"])
            gramos = numero(r["neto_g"])
            motivo = ""
            if estado == "sin_coincidencia":
                motivo = "sin_coincidencia_en_tpca"
            elif estado == "sugerida":
                motivo = "coincidencia_por_confirmar"
            elif "|" in r["neto_g"] or gramos is None or gramos <= 0:
                motivo = "gramos_sin_dato_o_multiples"
            elif not medida_valida(medida):
                motivo = "nombre_de_medida_dudoso"
            else:
                motivo = _verificar_fila(r, elegido[1], gramos)
            fila = {
                "codigo_tafera": r["codigo"],
                "pagina": r["pagina"],
                "alimento_tafera": alimento,
                "medida": medida,
                "gramos": r["neto_g"],
                "alimento_codigo": sugerido,
                "similitud": similar,
                "motivo": motivo,
            }
            (revision if motivo else cargables).append(fila)

    # Misma medida del mismo alimento con gramos distintos -> no se carga ninguna (no se adivina).
    gramos_por_clave = defaultdict(set)
    for f in cargables:
        gramos_por_clave[(f["alimento_codigo"], f["medida"])].add(f["gramos"])
    finales, vistos = [], set()
    for f in cargables:
        clave = (f["alimento_codigo"], f["medida"])
        if len(gramos_por_clave[clave]) > 1:
            f["motivo"] = "misma_medida_con_gramos_distintos"
            revision.append(f)
        elif clave not in vistos:
            vistos.add(clave)
            finales.append(f)
    return finales, revision, emparejados


def construir_factores(tpca):
    """Factor de corrección = 1 / (factor cocido->crudo de TAFERA), solo si no hay duda."""
    crudos = defaultdict(list)
    for f in tpca:
        if f["estado"] == "crudo":
            crudos[normalizar(f["nombre"])].append(f)
    t2 = leer("tafera_2016_tabla2_factores_cocido_a_crudo.csv")
    sancochados = defaultdict(int)
    for r in t2:
        if r["tipo_coccion"].lower().startswith("sancochad"):
            sancochados[(r["grupo"], r["alimento"], r["subgrupo"])] += 1
    cargados, revision = {}, []
    for r in t2:
        sancochado = r["tipo_coccion"].lower().startswith("sancochad")
        opciones = crudos.get(normalizar(r["alimento"]), [])
        factor = numero(r["factor_cocido_a_crudo"])
        motivo = ""
        if not sancochado:
            motivo = "tipo_de_coccion_no_cargado"
        elif sancochados[(r["grupo"], r["alimento"], r["subgrupo"])] != 1:
            motivo = "varias_filas_sancochadas"
        elif r["marcas"].strip():
            motivo = "dato_de_tablas_de_1985"
        elif not opciones:
            motivo = "sin_coincidencia_exacta_en_tpca"
        elif len(opciones) != 1:
            motivo = "varios_en_tpca"
        elif factor is None or factor <= 0:
            motivo = "factor_invalido"
        sugerido = opciones[0]["codigo"] if len(opciones) == 1 else ""
        if not motivo:
            invertido = (Decimal(1) / Decimal(str(factor))).quantize(
                Decimal("0.001"), rounding=ROUND_HALF_UP
            )
            cargados[sugerido] = str(invertido)
        revision.append(
            {
                "pagina": r["pagina"],
                "grupo": r["grupo"],
                "subgrupo": r["subgrupo"],
                "alimento_tafera": r["alimento"],
                "tipo_coccion": r["tipo_coccion"],
                "factor_cocido_a_crudo": r["factor_cocido_a_crudo"],
                "alimento_codigo": sugerido,
                "estado": "no_cargado" if motivo else "cargado",
                "motivo": motivo,
            }
        )
    return cargados, revision


def main():
    tpca, vinculados = construir_tpca()
    factores, rev_factores = construir_factores(tpca)
    for f in tpca:
        if f["codigo"] in factores:
            f["factor_correccion"] = factores[f["codigo"]]
    escribir(AQUI / "tpca_2023_alimentos.csv", list(tpca[0].keys()), tpca)

    medidas, rev_medidas, emparejados = construir_medidas(tpca)
    escribir(
        AQUI / "tafera_2016_medidas.csv",
        ["alimento_codigo", "medida", "gramos", "codigo_tafera", "alimento_tafera", "similitud"],
        medidas,
    )
    escribir(
        REVISION / "tafera_2016_medidas_por_revisar.csv",
        [
            "codigo_tafera",
            "pagina",
            "alimento_tafera",
            "medida",
            "gramos",
            "alimento_codigo",
            "similitud",
            "motivo",
        ],
        rev_medidas,
    )
    escribir(
        REVISION / "tafera_2016_factores_coccion.csv", list(rev_factores[0].keys()), rev_factores
    )

    estados = [v[0] for v in emparejados.values()]
    print(
        f"TPCA: {len(tpca)} alimentos; cocidos {sum(f['estado'] == 'cocido' for f in tpca)}; "
        f"cocido->crudo vinculados {vinculados}; carbohidratos aproximados "
        f"{sum(f['carbohidratos_aproximados'] == '1' for f in tpca)}; sin carbohidratos "
        f"{sum(not f['carbohidratos_g'] for f in tpca)}; factores cargados {len(factores)}"
    )
    print(
        f"TAFERA: {len(emparejados)} alimentos; segura {estados.count('segura')}, "
        f"sugerida {estados.count('sugerida')}, "
        f"sin coincidencia {estados.count('sin_coincidencia')}"
    )
    print(f"Medidas cargables {len(medidas)}; por revisar {len(rev_medidas)}")


if __name__ == "__main__":
    main()
