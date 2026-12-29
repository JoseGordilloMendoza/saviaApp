"""Endpoints de pacientes, etiquetas, nota permanente y cuenta de la app (historia 1)."""

import logging
import uuid

from django.db import transaction
from django.db.models import Max, Q
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics, serializers, status
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from archivos.servicio import ServicioArchivos
from nucleo.errores import Conflicto
from nucleo.html import limpiar_html
from nucleo.permisos import EsNutricionista
from nucleo.vistas import ConEspacio

from . import cuentas_app
from .fotos import preparar_foto
from .models import EstadoPaciente, Etiqueta, NotaPermanente, Paciente
from .serializers import (
    CuentaAppEntradaSerializer,
    CuentaAppSalidaSerializer,
    EtiquetaSerializer,
    NotaPermanenteEntradaSerializer,
    NotaPermanenteSalidaSerializer,
    PacienteListaSerializer,
    PacienteSerializer,
)

logger = logging.getLogger(__name__)


def _pacientes_del_espacio(request):
    return (
        Paciente.objects.filter(nutricionista=request.user.nutricionista)
        .annotate(ultima_consulta=Max("consultas__fecha"))
        .prefetch_related("etiquetas", "tutores")
    )


class PacientesVista(ConEspacio, generics.ListCreateAPIView):
    """`GET, POST pacientes/`"""

    queryset = Paciente.objects.annotate(ultima_consulta=Max("consultas__fecha")).prefetch_related(
        "etiquetas", "tutores"
    )

    def get_serializer_class(self):
        return PacienteListaSerializer if self.request.method == "GET" else PacienteSerializer

    @extend_schema(
        parameters=[
            OpenApiParameter("q", str, description="Busca por nombre, apellido o DNI"),
            OpenApiParameter("etiqueta", str, description="Id de una etiqueta"),
            OpenApiParameter("estado", str, description="activo (por defecto), archivado o todos"),
        ]
    )
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)

    def filter_queryset(self, consulta):
        consulta = super().filter_queryset(consulta)
        parametros = self.request.query_params

        estado = parametros.get("estado", EstadoPaciente.ACTIVO)
        if estado != "todos":
            if estado not in EstadoPaciente.values:
                raise serializers.ValidationError({"estado": "Usa activo, archivado o todos."})
            consulta = consulta.filter(estado=estado)

        etiqueta = parametros.get("etiqueta")
        if etiqueta:
            try:
                etiqueta = uuid.UUID(etiqueta)
            except ValueError as error:
                raise serializers.ValidationError({"etiqueta": "Etiqueta no válida."}) from error
            consulta = consulta.filter(etiquetas__pk=etiqueta)

        # Cada palabra debe aparecer en nombre, apellido o DNI: «ana per» encuentra a Ana Pérez
        for palabra in (parametros.get("q") or "").split():
            consulta = consulta.filter(
                Q(nombres__icontains=palabra)
                | Q(apellidos__icontains=palabra)
                | Q(dni__icontains=palabra)
            )
        # Con anotaciones, Django ignora el orden de Meta: se fija aquí para paginar estable
        return consulta.distinct().order_by("apellidos", "nombres", "pk")


class PacienteDetalleVista(ConEspacio, generics.RetrieveUpdateAPIView):
    """`GET, PATCH pacientes/{id}/`"""

    queryset = Paciente.objects.annotate(ultima_consulta=Max("consultas__fecha")).prefetch_related(
        "etiquetas", "tutores"
    )
    serializer_class = PacienteSerializer
    http_method_names = ["get", "patch", "head", "options"]


class AlmacenamientoNoDisponible(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = "No se pudo guardar la foto. Intenta nuevamente."
    default_code = "almacenamiento_no_disponible"


def _limpiar_foto_sin_registro(servicio, ruta):
    try:
        servicio.borrar(ruta)
    except Exception:
        logger.warning("No se pudo limpiar una foto cuya escritura en la base falló.")


class FotoPacienteVista(APIView):
    """`POST pacientes/{id}/foto/`: guarda una foto privada de perfil."""

    permission_classes = [EsNutricionista]
    parser_classes = [MultiPartParser]

    @extend_schema(
        request={"multipart/form-data": {"type": "object"}}, responses={200: PacienteSerializer}
    )
    def post(self, request, pk):
        propios = Paciente.objects.filter(nutricionista=request.user.nutricionista)
        paciente = get_object_or_404(propios, pk=pk)
        archivo = request.FILES.get("archivo")
        if archivo is None:
            raise ValidationError({"archivo": ["Elige una foto."]})
        contenido, tipo = preparar_foto(archivo)
        try:
            servicio = ServicioArchivos.desde_ajustes()
            ruta = servicio.subir(
                carpeta=f"pacientes/{paciente.pk}/perfil", contenido=contenido, tipo_mime=tipo
            )
        except Exception as error:
            raise AlmacenamientoNoDisponible() from error
        try:
            with transaction.atomic():
                paciente = get_object_or_404(propios.select_for_update(), pk=pk)
                paciente.foto = ruta
                paciente.save(update_fields=["foto"])
        except Exception:
            _limpiar_foto_sin_registro(servicio, ruta)
            raise
        # Las rutas anteriores se conservan para mantener el historial del expediente.
        contexto = {"request": request, "servicio_archivos": servicio}
        return Response(PacienteSerializer(paciente, context=contexto).data)


class _CambiarEstadoVista(APIView):
    permission_classes = [EsNutricionista]
    estado: str = ""

    @extend_schema(request=None, responses={200: PacienteSerializer})
    def post(self, request, pk):
        with transaction.atomic():
            paciente = get_object_or_404(
                Paciente.objects.select_for_update().filter(
                    nutricionista=request.user.nutricionista
                ),
                pk=pk,
            )
            if paciente.estado != self.estado:  # repetir la acción no cambia nada
                paciente.estado = self.estado
                paciente.save(update_fields=["estado"])
        paciente = get_object_or_404(_pacientes_del_espacio(request), pk=pk)
        return Response(PacienteSerializer(paciente, context={"request": request}).data)


class ArchivarPacienteVista(_CambiarEstadoVista):
    """`POST pacientes/{id}/archivar/`: no borra nada, solo lo saca del listado."""

    estado = EstadoPaciente.ARCHIVADO


class RestaurarPacienteVista(_CambiarEstadoVista):
    """`POST pacientes/{id}/restaurar/`"""

    estado = EstadoPaciente.ACTIVO


# ---------- Etiquetas ----------


class EtiquetasVista(ConEspacio, generics.ListCreateAPIView):
    """`GET, POST etiquetas/`. Lista corta del espacio: sin paginar."""

    queryset = Etiqueta.objects.all()
    serializer_class = EtiquetaSerializer
    pagination_class = None


class EtiquetaDetalleVista(ConEspacio, generics.RetrieveUpdateDestroyAPIView):
    """`PATCH, DELETE etiquetas/{id}/`. Borrarla la quita de los pacientes, no los borra."""

    queryset = Etiqueta.objects.all()
    serializer_class = EtiquetaSerializer
    http_method_names = ["patch", "delete", "options"]


# ---------- Nota permanente ----------


def _nota_a_dict(nota):
    if nota is None:
        return {"contenido_html": "", "version": None, "actualizado_en": None}
    return {
        "contenido_html": nota.contenido_html,
        "version": nota.version,
        "actualizado_en": nota.actualizado_en,
    }


class NotaPermanenteVista(APIView):
    """`GET, PUT pacientes/{id}/nota-permanente/`"""

    permission_classes = [EsNutricionista]

    def _paciente(self, request, pk, bloquear=False):
        consulta = Paciente.objects.filter(nutricionista=request.user.nutricionista)
        if bloquear:
            consulta = consulta.select_for_update()
        return get_object_or_404(consulta, pk=pk)

    @extend_schema(responses={200: NotaPermanenteSalidaSerializer})
    def get(self, request, pk):
        paciente = self._paciente(request, pk)
        nota = NotaPermanente.objects.filter(paciente=paciente).first()
        return Response(NotaPermanenteSalidaSerializer(_nota_a_dict(nota)).data)

    @extend_schema(
        request=NotaPermanenteEntradaSerializer, responses={200: NotaPermanenteSalidaSerializer}
    )
    def put(self, request, pk):
        entrada = NotaPermanenteEntradaSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        contenido = limpiar_html(entrada.validated_data["contenido_html"])
        version = entrada.validated_data.get("version")

        with transaction.atomic():
            paciente = self._paciente(request, pk, bloquear=True)  # serializa las escrituras
            nota = NotaPermanente.objects.filter(paciente=paciente).first()
            if nota is None:
                nota = NotaPermanente.objects.create(
                    nutricionista=paciente.nutricionista,
                    paciente=paciente,
                    contenido_html=contenido,
                )
            else:
                if version is None:
                    raise serializers.ValidationError(
                        {"version": "Falta la versión que leíste (campo version)."}
                    )
                if nota.version != version:
                    raise Conflicto(
                        "Otro cambio se guardó antes que el tuyo. Revisa la versión actual.",
                        codigo="version_vieja",
                        extra={
                            "version_actual": nota.version,
                            "actual": NotaPermanenteSalidaSerializer(_nota_a_dict(nota)).data,
                        },
                    )
                nota.contenido_html = contenido
                nota.save()
        return Response(NotaPermanenteSalidaSerializer(_nota_a_dict(nota)).data)


# ---------- Cuenta de la app ----------


class CuentaAppVista(APIView):
    """`POST pacientes/{id}/cuenta-app/`: crea o reinicia la cuenta con contraseña temporal."""

    permission_classes = [EsNutricionista]

    @extend_schema(
        request=CuentaAppEntradaSerializer,
        responses={200: CuentaAppSalidaSerializer, 201: CuentaAppSalidaSerializer},
    )
    def post(self, request, pk):
        paciente = get_object_or_404(
            Paciente.objects.filter(nutricionista=request.user.nutricionista), pk=pk
        )
        entrada = CuentaAppEntradaSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        resultado = cuentas_app.crear_o_reiniciar(
            paciente,
            correo=entrada.validated_data.get("correo"),
            tutor_id=entrada.validated_data.get("tutor"),
        )
        respuesta = Response(
            CuentaAppSalidaSerializer(resultado).data,
            status=status.HTTP_201_CREATED
            if resultado["accion"] == "creada"
            else status.HTTP_200_OK,
        )
        respuesta["Cache-Control"] = "no-store"  # la contraseña temporal no se guarda en cachés
        return respuesta
