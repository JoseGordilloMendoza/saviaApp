"""Historial de cambios con autor y fecha (constitución V, research R-05).

Los modelos marcados [H] en data-model.md declaran `history = historial()`.

El autor sale del usuario de la petición: `HistoryRequestMiddleware` guarda la petición y
Django REST Framework asigna `request.user` (ya autenticado con el token) a la petición de
Django, de modo que `simple_history` lo lee al guardar. Los cambios hechos desde el panel
de administración usan la sesión y también quedan con su autor.
"""

from simple_history.models import HistoricalRecords


def historial() -> HistoricalRecords:
    return HistoricalRecords()
