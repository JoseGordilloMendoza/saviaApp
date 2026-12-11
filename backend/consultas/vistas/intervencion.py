"""Diagnóstico PES y requerimientos (historia 5)."""

from drf_spectacular.utils import extend_schema
from rest_framework.response import Response
from rest_framework.views import APIView

from consultas import serializadores_intervencion as s
from consultas.modelos.diagnostico import DiagnosticoPES, EstadoDiagnostico, Requerimiento

from .base import ConsultaPropia, ModuloDeConsultaVista


class DiagnosticoVista(ModuloDeConsultaVista):
    """`GET, PATCH consultas/{id}/diagnostico/`"""

    modelo = DiagnosticoPES
    serializer_class = s.DiagnosticoPESSerializer


class ConfirmarDiagnosticoVista(ConsultaPropia, APIView):
    """`POST consultas/{id}/diagnostico/confirmar/`: la nutricionista da por bueno el PES."""

    @extend_schema(request=None, responses={200: s.DiagnosticoPESSerializer})
    def post(self, request, consulta_id):
        consulta = self.get_consulta()
        diagnostico, _ = DiagnosticoPES.objects.get_or_create(
            consulta=consulta, defaults={"nutricionista": consulta.nutricionista}
        )
        diagnostico.estado = EstadoDiagnostico.CONFIRMADO
        diagnostico.save(update_fields=["estado"])
        return Response(s.DiagnosticoPESSerializer(diagnostico, context={"request": request}).data)


class RequerimientoVista(ModuloDeConsultaVista):
    """`GET, PATCH consultas/{id}/requerimiento/`: valores ingresados a mano."""

    modelo = Requerimiento
    serializer_class = s.RequerimientoSerializer
