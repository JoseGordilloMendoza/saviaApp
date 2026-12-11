"""Notas, signos vitales, historia clínica, medicamentos y estilo de vida (historia 2)."""

from django.core.exceptions import ValidationError as ErrorDeValidacion
from django.db.models import Q
from django.http import Http404
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics, status
from rest_framework.response import Response

from consultas import serializadores_clinicos as s
from consultas.modelos.estilo_vida import EstiloVida
from consultas.modelos.historia_clinica import CondicionCatalogo, HistoriaClinica
from consultas.modelos.medicamentos import Medicamento, Suplemento
from consultas.modelos.notas import NotaConsulta
from consultas.modelos.signos_vitales import SignosVitales
from nucleo.permisos import EsNutricionista
from nucleo.texto import normalizar, texto_plano
from pacientes.models import Paciente

from .base import ItemDeConsultaVista, ItemsDeConsultaVista, ModuloDeConsultaVista


class NotaConsultaVista(ModuloDeConsultaVista):
    """`GET, PATCH consultas/{id}/nota/`"""

    modelo = NotaConsulta
    serializer_class = s.NotaConsultaSerializer


class BuscarNotasVista(generics.ListAPIView):
    """`GET notas/?paciente=&q=`: notas de las consultas del paciente (o de todo el espacio)."""

    permission_classes = [EsNutricionista]
    pagination_class = None
    serializer_class = s.NotaConsultaSerializer

    @extend_schema(
        parameters=[
            OpenApiParameter("paciente", str, description="Id del paciente"),
            OpenApiParameter("q", str, description="Texto a buscar, sin acentos ni mayúsculas"),
        ],
        responses={200: dict},
    )
    def list(self, request, *args, **kwargs):
        espacio = request.user.nutricionista
        notas = NotaConsulta.objects.filter(nutricionista=espacio).select_related(
            "consulta", "consulta__paciente"
        )
        paciente = request.query_params.get("paciente")
        if paciente:
            try:
                existe = Paciente.objects.filter(nutricionista=espacio, pk=paciente).exists()
            except (ValueError, ErrorDeValidacion):
                existe = False
            if not existe:
                raise Http404
            notas = notas.filter(consulta__paciente_id=paciente)
        q = normalizar(request.query_params.get("q", "")).strip()
        filas = []
        for nota in notas.order_by("-consulta__numero"):
            plano = texto_plano(nota.contenido_html)
            if not plano or (q and q not in normalizar(plano)):
                continue
            filas.append(
                {
                    "id": nota.pk,
                    "consulta": nota.consulta_id,
                    "numero": nota.consulta.numero,
                    "fecha": nota.consulta.fecha,
                    "paciente": nota.consulta.paciente_id,
                    "contenido_html": nota.contenido_html,
                    "fragmento": plano[:160],
                }
            )
        return Response(filas)


class SignosVitalesVista(ModuloDeConsultaVista):
    """`GET, PATCH consultas/{id}/signos-vitales/`"""

    modelo = SignosVitales
    serializer_class = s.SignosVitalesSerializer


class HistoriaClinicaVista(ModuloDeConsultaVista):
    """`GET, PATCH consultas/{id}/historia-clinica/`"""

    modelo = HistoriaClinica
    serializer_class = s.HistoriaClinicaSerializer


class CondicionesVista(generics.ListCreateAPIView):
    """`GET, POST condiciones/`: lista común y propia para el autocompletado y «Agregar»."""

    permission_classes = [EsNutricionista]
    pagination_class = None
    serializer_class = s.CondicionCatalogoSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return CondicionCatalogo.objects.none()
        espacio = self.request.user.nutricionista
        condiciones = CondicionCatalogo.objects.filter(
            Q(nutricionista__isnull=True) | Q(nutricionista=espacio)
        )
        tipo = self.request.query_params.get("tipo")
        if tipo:
            condiciones = condiciones.filter(tipo=tipo)
        q = normalizar(self.request.query_params.get("q", "")).strip()
        if q:
            ids = [c.pk for c in condiciones if q in normalizar(c.nombre)]
            condiciones = condiciones.filter(pk__in=ids)
        return condiciones.order_by("nombre")[:50]

    def create(self, request, *args, **kwargs):
        entrada = self.get_serializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        espacio = request.user.nutricionista
        nombre, tipo = entrada.validated_data["nombre"], entrada.validated_data["tipo"]
        existente = (
            CondicionCatalogo.objects.filter(
                Q(nutricionista__isnull=True) | Q(nutricionista=espacio),
                nombre__iexact=nombre,
                tipo=tipo,
            )
            .order_by("nutricionista")
            .first()
        )
        if existente:  # «Agregar» algo que ya existe devuelve lo que hay
            return Response(self.get_serializer(existente).data, status=status.HTTP_200_OK)
        creada = CondicionCatalogo.objects.create(nutricionista=espacio, nombre=nombre, tipo=tipo)
        return Response(self.get_serializer(creada).data, status=status.HTTP_201_CREATED)


class MedicamentosVista(ItemsDeConsultaVista):
    """`GET, POST consultas/{id}/medicamentos/`"""

    modelo = Medicamento
    serializer_class = s.MedicamentoSerializer


class MedicamentoDetalleVista(ItemDeConsultaVista):
    """`PATCH, DELETE consultas/{id}/medicamentos/{item}/`"""

    modelo = Medicamento
    serializer_class = s.MedicamentoSerializer


class SuplementosVista(ItemsDeConsultaVista):
    """`GET, POST consultas/{id}/suplementos/`"""

    modelo = Suplemento
    serializer_class = s.SuplementoSerializer


class SuplementoDetalleVista(ItemDeConsultaVista):
    """`PATCH, DELETE consultas/{id}/suplementos/{item}/`"""

    modelo = Suplemento
    serializer_class = s.SuplementoSerializer


class EstiloVidaVista(ModuloDeConsultaVista):
    """`GET, PATCH consultas/{id}/estilo-vida/`"""

    modelo = EstiloVida
    serializer_class = s.EstiloVidaSerializer
