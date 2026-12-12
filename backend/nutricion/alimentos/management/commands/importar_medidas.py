"""Importa medidas caseras de la base común y sus gramos por alimento (FR-036).

Columnas: alimento_codigo, medida, gramos. Las demás columnas (de dónde salió el dato) se ignoran.
`alimento_codigo` es el `codigo_fuente` de un alimento de la base común, que ya debe estar
importado. Es idempotente: vuelve a correr sin duplicar medidas ni equivalencias, y actualiza los
gramos si cambiaron. Nunca se carga una equivalencia sin gramos.

Uso: `python manage.py importar_medidas tafera_2016_medidas.csv`
"""

import csv
from decimal import Decimal, InvalidOperation
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from nutricion.alimentos.models import Alimento, EquivalenciaMedida, MedidaCasera

PREDETERMINADO = Path(__file__).resolve().parents[2] / "datos" / "tafera_2016_medidas.csv"


def importar_medidas(ruta: Path) -> tuple[int, int]:
    """Devuelve (equivalencias cargadas, medidas nuevas)."""
    with open(ruta, encoding="utf-8-sig", newline="") as archivo:
        filas = list(csv.DictReader(archivo))
    nuevas = 0
    with transaction.atomic():
        medidas = {m.nombre: m for m in MedidaCasera.objects.filter(nutricionista=None)}
        for n, fila in enumerate(filas, start=2):
            codigo, nombre = fila["alimento_codigo"].strip(), fila["medida"].strip()
            if not codigo or not nombre:
                raise CommandError(f"Fila {n}: faltan el alimento o la medida.")
            try:
                gramos = Decimal(fila["gramos"].strip().replace(",", "."))
            except InvalidOperation as error:
                raise CommandError(f"Fila {n}: «gramos» no es un número.") from error
            if gramos <= 0:
                raise CommandError(f"Fila {n}: los gramos deben ser mayores que cero.")
            alimento = Alimento.objects.filter(nutricionista=None, codigo_fuente=codigo).first()
            if alimento is None:
                raise CommandError(
                    f"Fila {n}: no existe el alimento {codigo} en la base común "
                    "(importa primero los alimentos)."
                )
            medida = medidas.get(nombre)
            if medida is None:
                medida = MedidaCasera.objects.create(nutricionista=None, nombre=nombre)
                medidas[nombre] = medida
                nuevas += 1
            EquivalenciaMedida.objects.update_or_create(
                medida=medida, alimento=alimento, defaults={"gramos": gramos}
            )
    return len(filas), nuevas


class Command(BaseCommand):
    help = "Importa medidas caseras y sus gramos por alimento desde un CSV."

    def add_arguments(self, parser):
        parser.add_argument("archivo", nargs="?", type=Path, default=PREDETERMINADO)

    def handle(self, *args, archivo, **opciones):
        if not archivo.exists():
            raise CommandError(f"No existe el archivo {archivo}.")
        total, nuevas = importar_medidas(archivo)
        self.stdout.write(
            self.style.SUCCESS(
                f"{total} equivalencias importadas de {archivo.name} ({nuevas} medidas nuevas)."
            )
        )
