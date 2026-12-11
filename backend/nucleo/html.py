"""Limpieza de texto con formato (research R-13). Solo se admite el formato básico."""

import nh3

ETIQUETAS_PERMITIDAS = {"p", "strong", "em", "ul", "ol", "li", "h3", "h4", "br"}


def limpiar_html(texto: str | None) -> str:
    """Quita todo lo que no sea formato básico: scripts, estilos, enlaces y atributos."""
    if not texto:
        return ""
    return nh3.clean(texto, tags=ETIQUETAS_PERMITIDAS, attributes={}, link_rel=None)
