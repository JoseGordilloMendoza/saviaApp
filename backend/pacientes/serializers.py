"""Serializadores de pacientes, tutores, etiquetas y notas (historia 1)."""

import logging
from functools import cached_property

from django.db import IntegrityError, transaction
from django.utils import timezone
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from archivos.servicio import ServicioArchivos
from nucleo.concurrencia import ConcurrenciaSerializerMixin
from nucleo.errores import Conflicto
from nutricion.calculos.edad import edad_en_anios_y_meses

from . import consentimiento
from .models import Consentimiento, Etiqueta, Paciente, QuienOtorga, Sexo, Tutor, validar_dni

MAYORIA_DE_EDAD = 18
logger = logging.getLogger(__name__)


def es_menor(fecha_nacimiento, hoy=None) -> bool:
    """Menor de 18 años a la fecha de hoy (FR-053)."""
    hoy = hoy or timezone.localdate()
    return edad_en_anios_y_meses(fecha_nacimiento, hoy)[0] < MAYORIA_DE_EDAD


def _espacio(serializador):
    return serializador.context["request"].user.nutricionista


# ---------- Etiquetas ----------


class EtiquetaResumenSerializer(serializers.ModelSerializer):
    class Meta:
        model = Etiqueta
        fields = ["id", "nombre"]
        read_only_fields = fields


class EtiquetaSerializer(ConcurrenciaSerializerMixin, serializers.ModelSerializer):
    class Meta:
        model = Etiqueta
        fields = ["id", "nombre", "version"]
        read_only_fields = ["id"]

    def validate_nombre(self, valor):
        nombre = " ".join(valor.split())
        if not nombre:
            raise serializers.ValidationError("Escribe el nombre de la etiqueta.")
        repetidas = Etiqueta.objects.filter(nutricionista=_espacio(self), nombre__iexact=nombre)
        if self.instance is not None:
            repetidas = repetidas.exclude(pk=self.instance.pk)
        if repetidas.exists():
            raise Conflicto(
                "Ya tienes una etiqueta con ese nombre.",
                codigo="etiqueta_repetida",
                extra={"campos": {"nombre": ["Ya tienes una etiqueta con ese nombre."]}},
            )
        return nombre


class EtiquetasDelEspacio(serializers.PrimaryKeyRelatedField):
    """Solo acepta etiquetas del espacio de quien escribe."""

    def get_queryset(self):
        return Etiqueta.objects.filter(nutricionista=_espacio(self))


# ---------- Tutor y consentimiento ----------


class TutorSerializer(serializers.ModelSerializer):
    dni = serializers.CharField(max_length=8, validators=[validar_dni])

    class Meta:
        model = Tutor
        fields = ["id", "nombres", "dni", "parentesco", "telefono", "correo"]
        read_only_fields = ["id"]
        extra_kwargs = {"nombres": {"required": True}, "parentesco": {"required": True}}

    def validate(self, datos):
        if not (datos.get("telefono") or datos.get("correo")):
            raise serializers.ValidationError(
                {"telefono": "Registra al menos un teléfono o un correo del tutor."}
            )
        return datos


class ConsentimientoEntradaSerializer(serializers.Serializer):
    """Quién acepta el tratamiento de datos. La versión del texto la fija el servidor."""

    otorgado_por = serializers.ChoiceField(choices=QuienOtorga.choices)


class ConsentimientoSalidaSerializer(serializers.ModelSerializer):
    class Meta:
        model = Consentimiento
        fields = ["otorgado_por", "version_texto", "fecha"]
        read_only_fields = fields


# ---------- Paciente ----------


class EdadSerializer(serializers.Serializer):
    anios = serializers.IntegerField()
    meses = serializers.IntegerField()


def _edad(paciente) -> dict:
    anios, meses = edad_en_anios_y_meses(paciente.fecha_nacimiento, timezone.localdate())
    return {"anios": anios, "meses": meses}


class FotoPacienteMixin:
    @cached_property
    def archivos(self):
        return self.context.get("servicio_archivos") or ServicioArchivos.desde_ajustes()

    @extend_schema_field(serializers.URLField(allow_null=True))
    def get_foto_url(self, paciente) -> str | None:
        if not paciente.foto:
            return None
        try:
            return self.archivos.url_firmada(paciente.foto)
        except Exception:
            logger.warning("No se pudo obtener la URL firmada de una foto de paciente.")
            return None


class PacienteListaSerializer(FotoPacienteMixin, serializers.ModelSerializer):
    """Fila del listado (FR-008): nombre, edad, etiquetas, cumplimiento y última consulta."""

    nombre_completo = serializers.SerializerMethodField()
    edad = serializers.SerializerMethodField()
    es_menor = serializers.SerializerMethodField()
    foto_url = serializers.SerializerMethodField()
    etiquetas = EtiquetaResumenSerializer(many=True, read_only=True)
    # El cálculo del cumplimiento está pendiente (P-14): mientras tanto siempre es nulo
    cumplimiento = serializers.SerializerMethodField()
    ultima_consulta = serializers.DateField(read_only=True, allow_null=True)

    class Meta:
        model = Paciente
        fields = [
            "id",
            "nombres",
            "apellidos",
            "nombre_completo",
            "foto_url",
            "edad",
            "es_menor",
            "etiquetas",
            "cumplimiento",
            "ultima_consulta",
            "estado",
        ]
        read_only_fields = fields

    def get_nombre_completo(self, paciente) -> str:
        return f"{paciente.nombres} {paciente.apellidos}"

    @extend_schema_field(EdadSerializer)
    def get_edad(self, paciente) -> dict:
        return _edad(paciente)

    def get_es_menor(self, paciente) -> bool:
        return es_menor(paciente.fecha_nacimiento)

    @extend_schema_field(serializers.FloatField(allow_null=True))
    def get_cumplimiento(self, paciente):
        return None


class PacienteSerializer(
    FotoPacienteMixin, ConcurrenciaSerializerMixin, serializers.ModelSerializer
):
    """Alta, expediente y edición. El alta exige consentimiento y, si es menor, tutor."""

    nombre_completo = serializers.SerializerMethodField()
    foto_url = serializers.SerializerMethodField()
    edad = serializers.SerializerMethodField()
    es_menor = serializers.SerializerMethodField()
    etiquetas = EtiquetasDelEspacio(many=True, required=False)
    tutores = TutorSerializer(many=True, read_only=True)
    consentimiento_vigente = serializers.SerializerMethodField()
    tiene_cuenta_app = serializers.SerializerMethodField()
    cumplimiento = serializers.SerializerMethodField()
    ultima_consulta = serializers.DateField(read_only=True, allow_null=True)
    # Solo para escribir
    tutor = TutorSerializer(write_only=True, required=False)
    consentimiento = ConsentimientoEntradaSerializer(write_only=True, required=False)

    class Meta:
        model = Paciente
        fields = [
            "id",
            "nombres",
            "apellidos",
            "nombre_completo",
            "foto_url",
            "fecha_nacimiento",
            "edad",
            "es_menor",
            "sexo",
            "dni",
            "telefono",
            "whatsapp",
            "correo",
            "direccion",
            "distrito",
            "provincia",
            "region",
            "pais",
            "motivo",
            "anotaciones",
            "gestante",
            "lactancia",
            "estado",
            "etiquetas",
            "tutores",
            "tutor",
            "consentimiento",
            "consentimiento_vigente",
            "tiene_cuenta_app",
            "cumplimiento",
            "ultima_consulta",
            "creado_en",
            "actualizado_en",
        ]
        read_only_fields = ["estado", "creado_en", "actualizado_en"]
        extra_kwargs = {
            "nombres": {"allow_blank": False},
            "apellidos": {"allow_blank": False},
            "dni": {"validators": []},  # la unicidad por espacio se revisa en validate()
        }

    # ----- lectura -----

    def get_nombre_completo(self, paciente) -> str:
        return f"{paciente.nombres} {paciente.apellidos}"

    @extend_schema_field(EdadSerializer)
    def get_edad(self, paciente) -> dict:
        return _edad(paciente)

    def get_es_menor(self, paciente) -> bool:
        return es_menor(paciente.fecha_nacimiento)

    @extend_schema_field(ConsentimientoSalidaSerializer(allow_null=True))
    def get_consentimiento_vigente(self, paciente):
        ultimo = paciente.consentimientos.order_by("-fecha").first()
        return ConsentimientoSalidaSerializer(ultimo).data if ultimo else None

    def get_tiene_cuenta_app(self, paciente) -> bool:
        if paciente.usuario_app_id:
            return True
        return any(t.usuario_app_id for t in paciente.tutores.all())

    @extend_schema_field(serializers.FloatField(allow_null=True))
    def get_cumplimiento(self, paciente):
        return None  # pendiente (P-14)

    # ----- validación -----

    def validate_dni(self, valor):
        if not valor.isdigit() or len(valor) != 8:
            raise serializers.ValidationError("El DNI debe tener 8 dígitos.")
        return valor

    def _valor(self, datos, campo, por_defecto=None):
        if campo in datos:
            return datos[campo]
        return getattr(self.instance, campo, por_defecto) if self.instance else por_defecto

    def validate(self, datos):
        errores = {}
        nacimiento = self._valor(datos, "fecha_nacimiento")
        hoy = timezone.localdate()

        if nacimiento and nacimiento > hoy:
            errores["fecha_nacimiento"] = "La fecha de nacimiento no puede ser futura."
        if not any(self._valor(datos, c, "") for c in ("telefono", "whatsapp", "correo")):
            errores["telefono"] = (
                "Registra al menos un medio de contacto (teléfono, WhatsApp o correo)."
            )
        sexo = self._valor(datos, "sexo")
        if sexo != Sexo.FEMENINO and (
            self._valor(datos, "gestante", False) or self._valor(datos, "lactancia", False)
        ):
            errores["gestante"] = "Gestación y lactancia solo aplican si el sexo es femenino."

        menor = bool(nacimiento) and nacimiento <= hoy and es_menor(nacimiento, hoy)
        tutor = datos.get("tutor")
        entrada = datos.get("consentimiento")

        if self.instance is None:
            if entrada is None:
                errores["consentimiento"] = "Falta registrar el consentimiento del paciente."
            elif menor and entrada["otorgado_por"] != QuienOtorga.TUTOR:
                errores["consentimiento"] = (
                    "Un paciente menor de 18 años necesita el consentimiento de su tutor."
                )
            elif not menor and entrada["otorgado_por"] != QuienOtorga.PACIENTE:
                errores["consentimiento"] = "Un paciente adulto da su propio consentimiento."
            if menor and tutor is None:
                errores["tutor"] = "Un paciente menor de 18 años necesita los datos de su tutor."
            if not menor and tutor is not None and nacimiento:
                errores["tutor"] = "Un paciente adulto no lleva tutor."
        else:
            if menor and tutor is None and not self.instance.tutores.exists():
                errores["tutor"] = "Un paciente menor de 18 años necesita los datos de su tutor."
            if entrada is not None and menor and entrada["otorgado_por"] != QuienOtorga.TUTOR:
                errores["consentimiento"] = (
                    "Un paciente menor de 18 años necesita el consentimiento de su tutor."
                )

        if errores:
            raise serializers.ValidationError(errores)

        # Después de los errores de formato: un DNI repetido es un conflicto con otro registro
        dni = datos.get("dni")
        if dni is not None:
            repetidos = Paciente.objects.filter(nutricionista=_espacio(self), dni=dni)
            if self.instance is not None:
                repetidos = repetidos.exclude(pk=self.instance.pk)
            if repetidos.exists():
                raise Conflicto(
                    "Ya tienes un paciente con ese DNI.",
                    codigo="dni_repetido",
                    extra={"campos": {"dni": ["Ya tienes un paciente con ese DNI."]}},
                )
        return datos

    # ----- escritura -----

    def _vincular_tutor(self, paciente, datos_tutor) -> Tutor:
        """Reutiliza al tutor del espacio con ese DNI (puede tener varios menores) o lo crea."""
        espacio = paciente.nutricionista
        tutor = Tutor.objects.filter(nutricionista=espacio, dni=datos_tutor["dni"]).first()
        if tutor is None:
            tutor = Tutor.objects.create(nutricionista=espacio, **datos_tutor)
        tutor.pacientes.add(paciente)
        return tutor

    def _registrar_extras(self, paciente, tutor, entrada):
        vinculado = self._vincular_tutor(paciente, tutor) if tutor else None
        if entrada is not None:
            titular = vinculado or paciente.tutores.first()
            consentimiento.registrar(
                paciente,
                entrada["otorgado_por"],
                titular if entrada["otorgado_por"] == QuienOtorga.TUTOR else None,
            )

    def create(self, validated_data):
        tutor = validated_data.pop("tutor", None)
        entrada = validated_data.pop("consentimiento", None)
        try:
            with transaction.atomic():
                paciente = super().create(validated_data)
                self._registrar_extras(paciente, tutor, entrada)
        except IntegrityError as error:  # dos altas simultáneas con el mismo DNI
            raise Conflicto(
                "Ya tienes un paciente con ese DNI.",
                codigo="dni_repetido",
                extra={"campos": {"dni": ["Ya tienes un paciente con ese DNI."]}},
            ) from error
        return paciente

    def update(self, instance, validated_data):
        tutor = validated_data.pop("tutor", None)
        entrada = validated_data.pop("consentimiento", None)
        with transaction.atomic():
            paciente = super().update(instance, validated_data)
            self._registrar_extras(paciente, tutor, entrada)
        return paciente


# ---------- Nota permanente ----------


class NotaPermanenteEntradaSerializer(serializers.Serializer):
    contenido_html = serializers.CharField(allow_blank=True, trim_whitespace=False)
    version = serializers.IntegerField(required=False, min_value=1)


class NotaPermanenteSalidaSerializer(serializers.Serializer):
    contenido_html = serializers.CharField()
    # Nulo mientras la nota no existe; el primer guardado la crea
    version = serializers.IntegerField(allow_null=True)
    actualizado_en = serializers.DateTimeField(allow_null=True)


# ---------- Cuenta de la app ----------


class CuentaAppEntradaSerializer(serializers.Serializer):
    correo = serializers.EmailField(required=False)
    tutor = serializers.UUIDField(required=False)


class CuentaAppSalidaSerializer(serializers.Serializer):
    correo = serializers.EmailField()
    rol = serializers.CharField()
    accion = serializers.ChoiceField(choices=["creada", "reiniciada"])
    contrasena_temporal = serializers.CharField()
