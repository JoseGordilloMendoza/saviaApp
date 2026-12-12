"""Importa alimentos de la base común desde un CSV (FR-040).

Columnas: codigo, nombre, estado, grupo, energia_kcal, proteinas_g, carbohidratos_g, grasas_g,
fibra_g, porcentaje_rendimiento, factor_correccion, crudo_codigo. Opcionales:
`carbohidratos_aproximados` (1 = son carbohidratos totales, no disponibles) y columnas
`otro_<nutriente>_<unidad>` (p. ej. `otro_calcio_mg`) que van a `otros_nutrientes` como
`{"calcio": {"valor": 236, "unidad": "mg"}}`. Una celda vacía queda como nulo («no disponible»),
nunca como cero. Es idempotente: vuelve a correr sin duplicar.

Uso: `python manage.py importar_alimentos archivo.csv --fuente "Tabla Peruana 2025"`
Sin archivo usa los alimentos ficticios de desarrollo (`datos/alimentos_demo.csv`).
"""

import csv
from decimal import Decimal, InvalidOperation
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from nutricion.alimentos.models import Alimento

DEMO = Path(__file__).resolve().parents[2] / "datos" / "alimentos_demo.csv"
NUMERICAS = [
    "energia_kcal",
    "proteinas_g",
    "carbohidratos_g",
    "grasas_g",
    "fibra_g",
    "porcentaje_rendimiento",
    "factor_correccion",
]


UNIDADES = {"g": "g", "mg": "mg", "ug": "µg", "kj": "kJ", "kcal": "kcal"}


def _otros_nutrientes(fila, n):
    """Columnas `otro_<nombre>_<unidad>` -> {nombre: {valor, unidad}}; las vacías se omiten."""
    otros = {}
    for columna, texto in fila.items():
        if not columna.startswith("otro_") or not (texto or "").strip():
            continue
        nombre, _, unidad = columna[len("otro_") :].rpartition("_")
        if unidad not in UNIDADES:
            raise CommandError(f"Fila {n}: la columna «{columna}» no termina en una unidad válida.")
        valor = _numero(texto, columna, n)
        otros[nombre] = {"valor": float(valor), "unidad": UNIDADES[unidad]}
    return otros


def _numero(texto, columna, fila):
    texto = (texto or "").strip().replace(",", ".")
    if not texto:
        return None
    try:
        return Decimal(texto)
    except InvalidOperation as error:
        raise CommandError(f"Fila {fila}: «{columna}» no es un número ({texto!r}).") from error


def importar(ruta: Path, fuente: str) -> int:
    with open(ruta, encoding="utf-8-sig", newline="") as archivo:
        filas = list(csv.DictReader(archivo))
    with transaction.atomic():
        por_codigo = {}
        for n, fila in enumerate(filas, start=2):
            if not fila["codigo"].strip() or not fila["nombre"].strip():
                raise CommandError(f"Fila {n}: faltan el código o el nombre.")
            valores = {c: _numero(fila.get(c), c, n) for c in NUMERICAS}
            marca = (fila.get("carbohidratos_aproximados") or "").strip().lower()
            aproximados = marca in ("1", "true", "si")
            alimento, _ = Alimento.objects.update_or_create(
                nutricionista=None,
                codigo_fuente=fila["codigo"].strip(),
                defaults={
                    "nombre": fila["nombre"].strip(),
                    "estado": fila["estado"].strip(),
                    "grupo": fila["grupo"].strip(),
                    "fuente": fuente,
                    "carbohidratos_aproximados": aproximados,
                    "otros_nutrientes": _otros_nutrientes(fila, n),
                    **valores,
                },
            )
            por_codigo[alimento.codigo_fuente] = alimento
        for fila in filas:
            crudo = (fila.get("crudo_codigo") or "").strip()
            if crudo:
                alimento = por_codigo[fila["codigo"].strip()]
                alimento.crudo_equivalente = por_codigo.get(crudo) or Alimento.objects.get(
                    nutricionista=None, codigo_fuente=crudo
                )
                alimento.save(update_fields=["crudo_equivalente"])
    return len(filas)


class Command(BaseCommand):
    help = "Importa alimentos de la base común desde un CSV."

    def add_arguments(self, parser):
        parser.add_argument("archivo", nargs="?", type=Path, default=DEMO)
        parser.add_argument("--fuente", default="Alimentos de demostración (datos ficticios)")

    def handle(self, *args, archivo, fuente, **opciones):
        if not archivo.exists():
            raise CommandError(f"No existe el archivo {archivo}.")
        total = importar(archivo, fuente)
        self.stdout.write(self.style.SUCCESS(f"{total} alimentos importados de {archivo.name}."))
