"""Consultas del paciente (historia 2): alta, detalle, corrección y cierre."""

from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from consultas import servicios
from consultas.models import Consulta
from consultas.serializadores import ConsultaNuevaSerializer, ConsultaSerializer
from nucleo.permisos import EsNutricionista
from nucleo.vistas import ConEspacio
from pacientes.models import Paciente


class ConsultasDePacienteVista(ConEspacio, generics.ListCreateAPIView):
    """`GET, POST pacientes/{id}/consultas/`"""

    queryset = Consulta.objects.select_related("paciente")
    serializer_class = ConsultaSerializer

    def get_paciente(self):
        if not hasattr(self, "_paciente"):
            self._paciente = get_object_or_404(
                Paciente.objects.filter(nutricionista=self.get_nutricionista()),
                pk=self.kwargs["paciente_id"],
            )
        return self._paciente

    def get_queryset(self):
        consultas = super().get_queryset()
        if getattr(self, "swagger_fake_view", False):
            return consultas
        return consultas.filter(paciente=self.get_paciente())

    @extend_schema(request=ConsultaNuevaSerializer, responses={201: ConsultaSerializer})
    def create(self, request, *args, **kwargs):
        paciente = self.get_paciente()
        entrada = ConsultaNuevaSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        consulta = servicios.crear_consulta(paciente=paciente, **entrada.validated_data)
        return Response(
            ConsultaSerializer(consulta, context=self.get_serializer_context()).data,
            status=status.HTTP_201_CREATED,
        )


class ConsultaDetalleVista(ConEspacio, generics.RetrieveUpdateAPIView):
    """`GET, PATCH consultas/{id}/`"""

    queryset = Consulta.objects.select_related("paciente")
    serializer_class = ConsultaSerializer
    http_method_names = ["get", "patch", "head", "options"]


class TerminarConsultaVista(APIView):
    """`POST consultas/{id}/terminar/`"""

    permission_classes = [EsNutricionista]

    @extend_schema(request=None, responses=ConsultaSerializer)
    def post(self, request, pk):
        consulta = get_object_or_404(
            Consulta.objects.select_related("paciente").filter(
                nutricionista=request.user.nutricionista
            ),
            pk=pk,
        )
        consulta = servicios.terminar_consulta(consulta)
        return Response(ConsultaSerializer(consulta, context={"request": request}).data)
