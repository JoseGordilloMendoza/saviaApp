"""Texto para búsquedas sin acentos ni mayúsculas."""

import re
import unicodedata

_ETIQUETAS = re.compile(r"<[^>]+>")


def normalizar(texto: str | None) -> str:
    """Minúsculas y sin acentos: «Hipertensión» y «hipertension» coinciden."""
    descompuesto = unicodedata.normalize("NFD", texto or "")
    return "".join(c for c in descompuesto if unicodedata.category(c) != "Mn").lower()


def texto_plano(html: str | None) -> str:
    """Quita las etiquetas de un HTML básico y junta los espacios."""
    return re.sub(r"\s+", " ", _ETIQUETAS.sub(" ", html or "")).strip()
