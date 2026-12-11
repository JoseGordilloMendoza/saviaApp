from drf_spectacular.utils import extend_schema
from rest_framework.response import Response
from rest_framework.views import APIView

from consultas.resumen import construir_resumen

from .base import ConsultaPropia


class ResumenVista(ConsultaPropia, APIView):
    """`GET consultas/{id}/resumen/`"""

    @extend_schema(responses={200: dict})
    def get(self, request, consulta_id):
        return Response(construir_resumen(self.get_consulta()))
