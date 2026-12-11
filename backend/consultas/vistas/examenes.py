"""Catálogo de exámenes, exámenes por paciente, referencias y resultados (FR-019, FR-055)."""

from django.core.exceptions import ValidationError as ErrorDeValidacion
from django.db import transaction
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics, status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from archivos.servicio import ServicioArchivos
from consultas import serializadores_clinicos as s
from consultas.modelos.examenes import (
    ExamenCatalogo,
    ExamenPaciente,
    ReferenciaExamenPaciente,
    ResultadoExamen,
)
from nucleo.permisos import EsNutricionista
from nucleo.vistas import ConEspacio
from pacientes.models import Paciente


def _servicio_archivos():
    """Cliente de Storage; devuelve `None` si faltan las credenciales (p. ej. en desarrollo)."""
    try:
        return ServicioArchivos.desde_ajustes()
    except RuntimeError:
        return None


class ExamenesCatalogoVista(ConEspacio, generics.ListCreateAPIView):
    """`GET, POST examenes-catalogo/`. Lista corta del espacio: sin paginar."""

    queryset = ExamenCatalogo.objects.all()
    serializer_class = s.ExamenCatalogoSerializer
    pagination_class = None


class ExamenCatalogoDetalleVista(ConEspacio, generics.UpdateAPIView):
    """`PATCH examenes-catalogo/{id}/`. `visible=false` lo oculta sin borrar sus resultados."""

    queryset = ExamenCatalogo.objects.all()
    serializer_class = s.ExamenCatalogoSerializer
    http_method_names = ["patch", "options"]


class PacientePropio:
    permission_classes = [EsNutricionista]

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        self.get_paciente()  # 404 antes de validar el cuerpo

    def get_paciente(self) -> Paciente:
        if not hasattr(self, "_paciente"):
            self._paciente = get_object_or_404(
                Paciente.objects.filter(nutricionista=self.request.user.nutricionista),
                pk=self.kwargs["paciente_id"],
            )
        return self._paciente


def _examen_con_referencia(paciente, examen) -> dict:
    datos = s.ExamenCatalogoSerializer(examen, context={"request": None}).data
    return {**datos, "referencia_efectiva": _numeros(s.referencia_efectiva(paciente, examen))}


def _numeros(referencia):
    return {
        "referencia_min": None
        if referencia["referencia_min"] is None
        else float(referencia["referencia_min"]),
        "referencia_max": None
        if referencia["referencia_max"] is None
        else float(referencia["referencia_max"]),
        "propia": referencia["propia"],
    }


class ExamenesDelPacienteVista(PacientePropio, APIView):
    """`GET, PUT pacientes/{id}/examenes/`: exámenes elegidos para el paciente (FR-019)."""

    def _lista(self, paciente):
        elegidos = ExamenPaciente.objects.filter(paciente=paciente).select_related("examen")
        return [_examen_con_referencia(paciente, e.examen) for e in elegidos]

    @extend_schema(responses={200: dict})
    def get(self, request, paciente_id):
        return Response(self._lista(self.get_paciente()))

    @extend_schema(request=s.ExamenesElegidosEntrada, responses={200: dict})
    def put(self, request, paciente_id):
        paciente = self.get_paciente()
        entrada = s.ExamenesElegidosEntrada(data=request.data)
        entrada.is_valid(raise_exception=True)
        ids = set(entrada.validated_data["examenes"])
        propios = {
            e.pk: e
            for e in ExamenCatalogo.objects.filter(nutricionista=paciente.nutricionista, pk__in=ids)
        }
        if set(propios) != ids:
            raise NotFound()  # un examen de otro espacio no existe para ella
        with transaction.atomic():
            ExamenPaciente.objects.filter(paciente=paciente).exclude(examen_id__in=ids).delete()
            for examen in propios.values():
                ExamenPaciente.objects.get_or_create(
                    paciente=paciente,
                    examen=examen,
                    defaults={"nutricionista": paciente.nutricionista},
                )
        return Response(self._lista(paciente))


class ReferenciaPacienteVista(PacientePropio, APIView):
    """`PUT, DELETE pacientes/{id}/examenes/{examen}/referencia/`"""

    def _examen(self, paciente):
        return get_object_or_404(
            ExamenCatalogo.objects.filter(nutricionista=paciente.nutricionista),
            pk=self.kwargs["examen_id"],
        )

    @extend_schema(request=s.ReferenciaPacienteEntrada, responses={200: dict})
    def put(self, request, paciente_id, examen_id):
        paciente = self.get_paciente()
        examen = self._examen(paciente)
        entrada = s.ReferenciaPacienteEntrada(data=request.data)
        entrada.is_valid(raise_exception=True)
        ReferenciaExamenPaciente.objects.update_or_create(
            paciente=paciente,
            examen=examen,
            defaults={**entrada.validated_data, "nutricionista": paciente.nutricionista},
        )
        return Response(_examen_con_referencia(paciente, examen))

    @extend_schema(responses={204: None})
    def delete(self, request, paciente_id, examen_id):
        paciente = self.get_paciente()
        examen = self._examen(paciente)
        ReferenciaExamenPaciente.objects.filter(paciente=paciente, examen=examen).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ResultadosVista(PacientePropio, generics.ListCreateAPIView):
    """`GET, POST pacientes/{id}/resultados/` (`?examen=` para la serie de una gráfica)."""

    serializer_class = s.ResultadoExamenSerializer

    def get_serializer_context(self):
        contexto = super().get_serializer_context()
        if not getattr(self, "swagger_fake_view", False):
            contexto["paciente"] = self.get_paciente()
            contexto["servicio_archivos"] = _servicio_archivos()
        return contexto

    @extend_schema(parameters=[OpenApiParameter("examen", str, description="Id del examen")])
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return ResultadoExamen.objects.none()
        resultados = ResultadoExamen.objects.filter(paciente=self.get_paciente())
        examen = self.request.query_params.get("examen")
        if examen:
            try:
                resultados = resultados.filter(examen_id=examen)
            except (ValueError, ErrorDeValidacion):
                resultados = resultados.none()
        return resultados.select_related("examen")


class ArchivoResultadoVista(PacientePropio, APIView):
    """`POST pacientes/{id}/resultados/{r}/archivo/`: sube el PDF o la foto del examen."""

    parser_classes = [MultiPartParser]

    @extend_schema(request={"multipart/form-data": {"type": "object"}}, responses={200: dict})
    def post(self, request, paciente_id, resultado_id):
        paciente = self.get_paciente()
        resultado = get_object_or_404(
            ResultadoExamen.objects.filter(paciente=paciente), pk=resultado_id
        )
        archivo = request.FILES.get("archivo")
        if archivo is None:
            raise ValidationError({"archivo": ["Elige un archivo."]})
        servicio = _servicio_archivos()
        if servicio is None:
            raise ValidationError({"archivo": ["El almacenamiento de archivos no está listo."]})
        ruta = servicio.subir(
            carpeta=f"resultados/{paciente.pk}",
            contenido=archivo.read(),
            tipo_mime=archivo.content_type,
        )
        anterior = resultado.archivo
        resultado.archivo = ruta
        resultado.save(update_fields=["archivo"])
        if anterior:
            servicio.borrar(anterior)
        contexto = {"paciente": paciente, "servicio_archivos": servicio, "request": request}
        return Response(s.ResultadoExamenSerializer(resultado, context=contexto).data)
