"""Plan de alimentación: consulta → plan → comidas → ítems (historia 5)."""

from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import generics
from rest_framework.response import Response
from rest_framework.views import APIView

from consultas.models import Consulta
from consultas.vistas.base import ConsultaPropia
from nucleo.errores import Conflicto
from nucleo.permisos import EsNutricionista

from . import servicios
from .models import ComidaPlan, EstadoPlan, ItemPlan, PlanAlimentacion
from .serializers import (
    ComidaPlanSerializer,
    ConfiguracionSemaforoSerializer,
    ItemPlanSerializer,
    PlanListaSerializer,
    PlanSerializer,
)


def _espacio(request):
    return request.user.nutricionista


def _plan_propio(request, pk) -> PlanAlimentacion:
    return get_object_or_404(
        PlanAlimentacion.objects.filter(nutricionista=_espacio(request)), pk=pk
    )


def _exigir_borrador(plan: PlanAlimentacion) -> None:
    if plan.estado != EstadoPlan.BORRADOR:
        raise Conflicto(
            "Este plan ya está publicado. Crea una versión nueva para cambiarlo.",
            codigo="plan_publicado",
        )


class PlanesDeConsultaVista(ConsultaPropia, generics.ListCreateAPIView):
    """`GET, POST consultas/{id}/planes/`: el POST crea un borrador vacío."""

    pagination_class = None
    serializer_class = PlanListaSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return PlanAlimentacion.objects.none()
        return PlanAlimentacion.objects.filter(consulta=self.get_consulta())

    def create(self, request, *args, **kwargs):
        consulta: Consulta = self.get_consulta()
        if PlanAlimentacion.objects.filter(consulta=consulta, estado=EstadoPlan.BORRADOR).exists():
            raise Conflicto("Esta consulta ya tiene un borrador.", codigo="borrador_existente")
        plan = PlanAlimentacion.objects.create(
            nutricionista=consulta.nutricionista,
            consulta=consulta,
            numero_version=servicios.siguiente_numero(consulta),
        )
        return Response(PlanListaSerializer(plan).data, status=201)


class PlanDetalleVista(generics.RetrieveDestroyAPIView):
    """`GET, DELETE planes/{id}/`: solo un borrador se puede eliminar."""

    permission_classes = [EsNutricionista]
    serializer_class = PlanSerializer

    def get_object(self):
        return _plan_propio(self.request, self.kwargs["pk"])

    def perform_destroy(self, plan):
        _exigir_borrador(plan)
        plan.delete()


class ComidasDePlanVista(generics.CreateAPIView):
    """`POST planes/{id}/comidas/`"""

    permission_classes = [EsNutricionista]
    serializer_class = ComidaPlanSerializer

    def perform_create(self, serializer):
        plan = _plan_propio(self.request, self.kwargs["plan_id"])
        _exigir_borrador(plan)
        serializer.save(nutricionista=plan.nutricionista, plan=plan)


class ComidaDetalleVista(generics.RetrieveUpdateDestroyAPIView):
    """`PATCH, DELETE comidas/{id}/`"""

    permission_classes = [EsNutricionista]
    serializer_class = ComidaPlanSerializer
    http_method_names = ["patch", "delete", "options"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return ComidaPlan.objects.none()
        return ComidaPlan.objects.filter(nutricionista=_espacio(self.request)).select_related(
            "plan"
        )

    def check_object_permissions(self, request, obj):
        super().check_object_permissions(request, obj)
        _exigir_borrador(obj.plan)


class ItemsDeComidaVista(generics.CreateAPIView):
    """`POST comidas/{id}/items/`: agrega un alimento o una receta con su peso neto."""

    permission_classes = [EsNutricionista]
    serializer_class = ItemPlanSerializer

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        self.comida = get_object_or_404(  # 404 antes de validar el cuerpo
            ComidaPlan.objects.filter(nutricionista=_espacio(request)).select_related("plan"),
            pk=kwargs["comida_id"],
        )

    def perform_create(self, serializer):
        _exigir_borrador(self.comida.plan)
        serializer.save(nutricionista=self.comida.nutricionista, comida=self.comida)


class ItemDetalleVista(generics.RetrieveUpdateDestroyAPIView):
    """`PATCH, DELETE items/{id}/`"""

    permission_classes = [EsNutricionista]
    serializer_class = ItemPlanSerializer
    http_method_names = ["patch", "delete", "options"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return ItemPlan.objects.none()
        return ItemPlan.objects.filter(nutricionista=_espacio(self.request)).select_related(
            "comida__plan"
        )

    def check_object_permissions(self, request, obj):
        super().check_object_permissions(request, obj)
        _exigir_borrador(obj.comida.plan)


class PublicarPlanVista(APIView):
    """`POST planes/{id}/publicar/`: desde aquí el paciente lo ve en la app (FR-038)."""

    permission_classes = [EsNutricionista]

    @extend_schema(request=None, responses={200: PlanSerializer})
    def post(self, request, plan_id):
        plan = _plan_propio(request, plan_id)
        _exigir_borrador(plan)
        if not ItemPlan.objects.filter(comida__plan=plan).exists():
            raise Conflicto("Agrega al menos un alimento antes de publicar.", codigo="plan_vacio")
        plan = servicios.publicar(plan)
        return Response(PlanSerializer(plan, context={"request": request}).data)


class NuevaVersionVista(APIView):
    """`POST planes/{id}/nueva-version/`: copia el plan como borrador nuevo."""

    permission_classes = [EsNutricionista]

    @extend_schema(request=None, responses={201: PlanSerializer})
    def post(self, request, plan_id):
        plan = _plan_propio(request, plan_id)
        if plan.estado == EstadoPlan.BORRADOR:
            raise Conflicto("Este plan ya es un borrador.", codigo="plan_en_borrador")
        if PlanAlimentacion.objects.filter(
            consulta=plan.consulta, estado=EstadoPlan.BORRADOR
        ).exists():
            raise Conflicto("Esta consulta ya tiene un borrador.", codigo="borrador_existente")
        copia = servicios.nueva_version(plan)
        return Response(PlanSerializer(copia, context={"request": request}).data, status=201)


class ImpresionPlanVista(APIView):
    """`GET planes/{id}/impresion/`: datos del plan para la hoja A4 (FR-039)."""

    permission_classes = [EsNutricionista]

    @extend_schema(responses={200: dict})
    def get(self, request, plan_id):
        plan = _plan_propio(request, plan_id)
        paciente = plan.consulta.paciente
        nutricionista = plan.nutricionista
        return Response(
            {
                "paciente": f"{paciente.nombres} {paciente.apellidos}",
                "nutricionista": nutricionista.nombres,
                "especialidad": nutricionista.especialidad,
                "contacto": nutricionista.contacto,
                "plan": PlanSerializer(plan, context={"request": request}).data,
            }
        )


class ConfiguracionSemaforoVista(generics.RetrieveUpdateAPIView):
    """`GET, PATCH configuracion/semaforo/`: límites propios; el verde (90-110 %) no cambia."""

    permission_classes = [EsNutricionista]
    serializer_class = ConfiguracionSemaforoSerializer
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        return _espacio(self.request)
