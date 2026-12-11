"""Agenda (historia 8, FR-007): citas del espacio con aviso de cruce, sin bloquear."""

from datetime import datetime, time, timedelta

from django.db import models
from django.db.models import F, Q
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_field
from rest_framework import generics, serializers, status
from rest_framework.response import Response

from nucleo.concurrencia import ConcurrenciaSerializerMixin
from nucleo.historial import historial
from nucleo.modelos import ModeloEspacio
from nucleo.vistas import ConEspacio
from nutricion.calculos.edad import edad_en_anios_y_meses

from .models import Paciente


class Cita(ModeloEspacio):
    paciente = models.ForeignKey(Paciente, on_delete=models.CASCADE, related_name="citas")
    inicio = models.DateTimeField(db_index=True)
    fin = models.DateTimeField()
    nota = models.CharField(max_length=300, blank=True, default="")

    history = historial()

    class Meta:
        ordering = ["inicio"]
        constraints = [
            models.CheckConstraint(condition=Q(fin__gt=F("inicio")), name="cita_fin_despues_inicio")
        ]

    def __str__(self):
        return f"Cita de {self.paciente} el {self.inicio:%Y-%m-%d %H:%M}"


def cruces_de(cita: Cita) -> models.QuerySet:
    """Otras citas del mismo espacio que se solapan con ésta (se avisa, no se bloquea)."""
    return (
        Cita.objects.filter(
            nutricionista=cita.nutricionista, inicio__lt=cita.fin, fin__gt=cita.inicio
        )
        .exclude(pk=cita.pk)
        .select_related("paciente")
    )


class CitaSerializer(ConcurrenciaSerializerMixin, serializers.ModelSerializer):
    paciente_nombre = serializers.SerializerMethodField()
    paciente_edad = serializers.SerializerMethodField()

    class Meta:
        model = Cita
        fields = [
            "id",
            "paciente",
            "paciente_nombre",
            "paciente_edad",
            "inicio",
            "fin",
            "nota",
            "version",
        ]

    def get_fields(self):
        campos = super().get_fields()
        pedido = self.context.get("request")
        if pedido is not None and hasattr(pedido.user, "nutricionista"):
            campos["paciente"].queryset = Paciente.objects.filter(
                nutricionista=pedido.user.nutricionista
            )
        return campos

    @extend_schema_field(OpenApiTypes.STR)
    def get_paciente_nombre(self, cita) -> str:
        return f"{cita.paciente.nombres} {cita.paciente.apellidos}"

    @extend_schema_field(OpenApiTypes.OBJECT)
    def get_paciente_edad(self, cita) -> dict:
        anios, meses = edad_en_anios_y_meses(cita.paciente.fecha_nacimiento, timezone.localdate())
        return {"anios": anios, "meses": meses}

    def validate(self, datos):
        inicio = datos.get("inicio", self.instance.inicio if self.instance else None)
        fin = datos.get("fin", self.instance.fin if self.instance else None)
        if inicio and fin and fin <= inicio:
            raise serializers.ValidationError({"fin": ["El fin debe ser posterior al inicio."]})
        return datos


class CitaConCrucesSerializer(CitaSerializer):
    cruces = serializers.SerializerMethodField()

    class Meta(CitaSerializer.Meta):
        fields = [*CitaSerializer.Meta.fields, "cruces"]

    @extend_schema_field(CitaSerializer(many=True))
    def get_cruces(self, cita):
        return CitaSerializer(cruces_de(cita), many=True, context=self.context).data


class CitasVista(ConEspacio, generics.ListCreateAPIView):
    """`GET, POST citas/` (`?desde=&hasta=`): la respuesta de alta y de cambio trae `cruces`."""

    queryset = Cita.objects.select_related("paciente")

    def get_serializer_class(self):
        return CitaConCrucesSerializer if self.request.method == "POST" else CitaSerializer

    @extend_schema(
        parameters=[
            OpenApiParameter("desde", OpenApiTypes.DATE, description="Primer día, inclusive."),
            OpenApiParameter("hasta", OpenApiTypes.DATE, description="Último día, inclusive."),
        ]
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    def get_queryset(self):
        citas = super().get_queryset()
        zona = timezone.get_current_timezone()

        def dia(nombre: str, sumar: int = 0):
            texto = self.request.query_params.get(nombre)
            if not texto:
                return None
            try:
                fecha = serializers.DateField().to_internal_value(texto)
            except serializers.ValidationError:
                raise serializers.ValidationError(
                    {nombre: ["Fecha no válida (AAAA-MM-DD)."]}
                ) from None
            return datetime.combine(fecha + timedelta(days=sumar), time.min, tzinfo=zona)

        if (desde := dia("desde")) is not None:
            citas = citas.filter(inicio__gte=desde)
        if (hasta := dia("hasta", 1)) is not None:
            citas = citas.filter(inicio__lt=hasta)
        return citas


class CitaDetalleVista(ConEspacio, generics.RetrieveUpdateDestroyAPIView):
    """`PATCH, DELETE citas/{id}/`"""

    queryset = Cita.objects.select_related("paciente")
    http_method_names = ["patch", "delete", "options"]

    def get_serializer_class(self):
        return CitaConCrucesSerializer if self.request.method == "PATCH" else CitaSerializer

    def delete(self, request, *args, **kwargs):
        self.get_object().delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
