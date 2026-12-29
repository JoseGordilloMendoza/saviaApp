"""Alimentos, medidas caseras y recetas (historia 4)."""

from django.db.models import Case, Count, IntegerField, Prefetch, Q, Value, When
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from nucleo.permisos import EsNutricionista
from nucleo.texto import normalizar

from . import serializers as s
from .models import Alimento, EquivalenciaMedida, FactorPropio, MedidaCasera, RendimientoPropio
from .recetas import Receta

SOLO_LECTURA = "Los alimentos de la base común son de solo lectura."


def _visibles(espacio):
    return Alimento.objects.filter(Q(nutricionista__isnull=True) | Q(nutricionista=espacio))


class AlimentosVista(generics.ListCreateAPIView):
    """`GET alimentos/?q=&estado=&origen=&grupo=` y `POST alimentos/` (alimento propio)."""

    permission_classes = [EsNutricionista]
    serializer_class = s.AlimentoSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Alimento.objects.none()
        espacio = self.request.user.nutricionista
        alimentos = _visibles(espacio)
        p = self.request.query_params
        busqueda = normalizar(p.get("q", "").strip())
        if busqueda:
            alimentos = alimentos.filter(nombre_busqueda__contains=busqueda).annotate(
                prioridad=Case(
                    When(nombre_busqueda__startswith=busqueda, then=Value(0)),
                    default=Value(1),
                    output_field=IntegerField(),
                )
            ).order_by("prioridad", "nombre", "id")
        if p.get("estado") in ("crudo", "cocido"):
            alimentos = alimentos.filter(estado=p["estado"])
        if p.get("origen") == "comun":
            alimentos = alimentos.filter(nutricionista__isnull=True)
        elif p.get("origen") == "propio":
            alimentos = alimentos.filter(nutricionista=espacio)
        if p.get("grupo"):
            alimentos = alimentos.filter(grupo__iexact=p["grupo"])
        medidas = EquivalenciaMedida.objects.filter(
            Q(medida__nutricionista__isnull=True) | Q(medida__nutricionista=espacio)
        ).select_related("medida")
        return alimentos.prefetch_related(
            Prefetch(
                "medidas", queryset=medidas.order_by("medida__nombre"), to_attr="medidas_visibles"
            )
        )

    def get_serializer_context(self):
        contexto = super().get_serializer_context()
        if not getattr(self, "swagger_fake_view", False):
            contexto["factores_propios"] = dict(
                FactorPropio.objects.filter(
                    nutricionista=self.request.user.nutricionista
                ).values_list("alimento_id", "factor_correccion")
            )
            contexto["rendimientos_propios"] = dict(
                RendimientoPropio.objects.filter(
                    nutricionista=self.request.user.nutricionista
                ).values_list("alimento_id", "porcentaje_rendimiento")
            )
        return contexto

    @extend_schema(
        parameters=[
            OpenApiParameter("q", str, description="Texto a buscar, sin acentos ni mayúsculas"),
            OpenApiParameter("estado", str, description="crudo o cocido"),
            OpenApiParameter("origen", str, description="comun o propio"),
            OpenApiParameter(
                "grupo", str, description="Grupo de alimentos, sin distinguir mayúsculas"
            ),
        ]
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    def perform_create(self, serializer):
        serializer.save(nutricionista=self.request.user.nutricionista)


class AlimentoGruposVista(APIView):
    """`GET alimentos/grupos/`: los grupos que tienen alimentos visibles y cuántos son."""

    permission_classes = [EsNutricionista]

    @extend_schema(
        responses={
            200: {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {"grupo": {"type": "string"}, "total": {"type": "integer"}},
                    "required": ["grupo", "total"],
                },
            }
        }
    )
    def get(self, request):
        grupos = (
            _visibles(request.user.nutricionista)
            .exclude(grupo="")
            .values("grupo")
            .annotate(total=Count("id"))
            .order_by("grupo")
        )
        return Response(list(grupos))


class AlimentoDetalleVista(generics.RetrieveUpdateDestroyAPIView):
    """`PATCH, DELETE alimentos/{id}/`: solo propios; sobre la base común responde 403."""

    permission_classes = [EsNutricionista]
    serializer_class = s.AlimentoSerializer
    http_method_names = ["patch", "delete", "options"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Alimento.objects.none()
        return _visibles(self.request.user.nutricionista)

    def check_object_permissions(self, request, obj):
        super().check_object_permissions(request, obj)
        if obj.es_comun:
            raise PermissionDenied(SOLO_LECTURA)

    def perform_destroy(self, instance):
        from django.db.models import ProtectedError

        try:
            instance.delete()
        except ProtectedError as error:
            raise ValidationError(
                {"alimento": ["Está en una receta o un plan; quítalo de ahí primero."]}
            ) from error


class FactorPropioVista(APIView):
    """`PUT, DELETE alimentos/{id}/factor-propio/` (FR-054): solo para alimentos comunes."""

    permission_classes = [EsNutricionista]

    def _alimento(self, request, pk):
        return get_object_or_404(_visibles(request.user.nutricionista), pk=pk)

    @extend_schema(request=s.FactorPropioSerializer, responses={200: s.FactorPropioSerializer})
    def put(self, request, pk):
        alimento = self._alimento(request, pk)
        if not alimento.es_comun:
            raise ValidationError(
                {"alimento": ["Un alimento propio ya tiene su factor de corrección."]}
            )
        entrada = s.FactorPropioSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        factor, _ = FactorPropio.objects.update_or_create(
            alimento=alimento,
            nutricionista=request.user.nutricionista,
            defaults={"factor_correccion": entrada.validated_data["factor_correccion"]},
        )
        return Response(s.FactorPropioSerializer(factor).data)

    @extend_schema(responses={204: None})
    def delete(self, request, pk):
        alimento = self._alimento(request, pk)
        FactorPropio.objects.filter(
            alimento=alimento, nutricionista=request.user.nutricionista
        ).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class RendimientoPropioVista(APIView):
    """Guarda un rendimiento privado sin editar la base común."""

    permission_classes = [EsNutricionista]

    def _alimento(self, request, pk):
        alimento = get_object_or_404(_visibles(request.user.nutricionista), pk=pk)
        if not alimento.es_comun:
            raise ValidationError({"alimento": ["Edita el rendimiento del alimento propio."]})
        return alimento

    @extend_schema(
        request=s.RendimientoPropioSerializer, responses={200: s.RendimientoPropioSerializer}
    )
    def put(self, request, pk):
        alimento = self._alimento(request, pk)
        entrada = s.RendimientoPropioSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        RendimientoPropio.objects.update_or_create(
            alimento=alimento,
            nutricionista=request.user.nutricionista,
            defaults=entrada.validated_data,
        )
        return Response(entrada.data)

    @extend_schema(responses={204: None})
    def delete(self, request, pk):
        alimento = self._alimento(request, pk)
        RendimientoPropio.objects.filter(
            alimento=alimento, nutricionista=request.user.nutricionista
        ).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


def _medidas(espacio):
    return MedidaCasera.objects.filter(
        Q(nutricionista__isnull=True) | Q(nutricionista=espacio)
    ).prefetch_related("equivalencias__alimento")


class MedidasCaserasVista(generics.ListCreateAPIView):
    """`GET, POST medidas-caseras/`"""

    permission_classes = [EsNutricionista]
    serializer_class = s.MedidaCaseraSerializer
    pagination_class = None

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return MedidaCasera.objects.none()
        return _medidas(self.request.user.nutricionista)

    def perform_create(self, serializer):
        serializer.save(nutricionista=self.request.user.nutricionista)


class MedidaCaseraDetalleVista(generics.RetrieveUpdateDestroyAPIView):
    """`PATCH, DELETE medidas-caseras/{id}/`: solo propias."""

    permission_classes = [EsNutricionista]
    serializer_class = s.MedidaCaseraSerializer
    http_method_names = ["patch", "delete", "options"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return MedidaCasera.objects.none()
        return _medidas(self.request.user.nutricionista)

    def check_object_permissions(self, request, obj):
        super().check_object_permissions(request, obj)
        if obj.nutricionista_id is None:
            raise PermissionDenied("Las medidas comunes son de solo lectura.")


class RecetasVista(generics.ListCreateAPIView):
    """`GET, POST recetas/`"""

    permission_classes = [EsNutricionista]
    serializer_class = s.RecetaSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Receta.objects.none()
        recetas = Receta.objects.filter(nutricionista=self.request.user.nutricionista)
        q = self.request.query_params.get("q")
        return recetas.filter(nombre__icontains=q) if q else recetas

    def perform_create(self, serializer):
        serializer.save(nutricionista=self.request.user.nutricionista)


class RecetaDetalleVista(generics.RetrieveUpdateDestroyAPIView):
    """`GET, PATCH, DELETE recetas/{id}/`"""

    permission_classes = [EsNutricionista]
    serializer_class = s.RecetaSerializer
    http_method_names = ["get", "patch", "delete", "head", "options"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Receta.objects.none()
        return Receta.objects.filter(nutricionista=self.request.user.nutricionista)
