"""Piezas comunes de las vistas de los módulos de la consulta."""

from django.db import IntegrityError
from django.shortcuts import get_object_or_404
from rest_framework import generics

from consultas.models import Consulta
from nucleo.permisos import EsNutricionista


class ConsultaPropia:
    """Resuelve `consulta_id` de la URL dentro del espacio de la nutricionista (404 si no)."""

    permission_classes = [EsNutricionista]

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        self.get_consulta()  # 404 antes de validar el cuerpo: una consulta ajena no existe

    def get_consulta(self) -> Consulta:
        if not hasattr(self, "_consulta"):
            self._consulta = get_object_or_404(
                Consulta.objects.select_related("paciente").filter(
                    nutricionista=self.request.user.nutricionista
                ),
                pk=self.kwargs["consulta_id"],
            )
        return self._consulta


class ModuloDeConsultaVista(ConsultaPropia, generics.RetrieveUpdateAPIView):
    """`GET, PATCH consultas/{id}/<módulo>/`: un registro por consulta, creado al primer uso."""

    modelo = None
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        consulta = self.get_consulta()
        try:
            objeto, _ = self.modelo.objects.get_or_create(
                consulta=consulta, defaults={"nutricionista": consulta.nutricionista}
            )
        except IntegrityError:  # dos primeras lecturas a la vez
            objeto = self.modelo.objects.get(consulta=consulta)
        self.check_object_permissions(self.request, objeto)
        return objeto


class ItemsDeConsultaVista(ConsultaPropia, generics.ListCreateAPIView):
    """`GET, POST consultas/{id}/<lista>/`: filas de la consulta, sin paginar."""

    modelo = None
    pagination_class = None

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return self.modelo.objects.none()
        return self.modelo.objects.filter(consulta=self.get_consulta())

    def perform_create(self, serializer):
        consulta = self.get_consulta()
        serializer.save(nutricionista=consulta.nutricionista, consulta=consulta)


class ItemDeConsultaVista(ConsultaPropia, generics.RetrieveUpdateDestroyAPIView):
    """`PATCH, DELETE consultas/{id}/<lista>/{item}/`"""

    modelo = None
    http_method_names = ["patch", "delete", "options"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return self.modelo.objects.none()
        return self.modelo.objects.filter(consulta=self.get_consulta())
