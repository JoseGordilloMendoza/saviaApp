"""Clases base de vistas para recursos privados de una nutricionista (constitución I).

Todo recurso se filtra por el espacio del usuario autenticado. Un identificador de otro
espacio no existe para ella: la respuesta es 404, igual que para uno inexistente.
"""

from .permisos import EsNutricionista


class ConEspacio:
    """Mezcla para vistas genéricas de DRF cuyo modelo es `ModeloEspacio`."""

    permission_classes = [EsNutricionista]

    def get_nutricionista(self):
        return self.request.user.nutricionista

    def get_queryset(self):
        consulta = super().get_queryset()
        if getattr(self, "swagger_fake_view", False):  # generación del esquema OpenAPI
            return consulta.none()
        return consulta.filter(nutricionista=self.get_nutricionista())

    def perform_create(self, serializer):
        serializer.save(nutricionista=self.get_nutricionista())
