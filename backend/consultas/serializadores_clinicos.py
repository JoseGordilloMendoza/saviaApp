"""Serializadores de los módulos clínicos de la consulta (historia 2)."""

from datetime import date
from decimal import Decimal, InvalidOperation

from django.db import IntegrityError, transaction
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from nucleo.campos import NumeroDecimal
from nucleo.concurrencia import ConcurrenciaSerializerMixin
from nucleo.errores import Conflicto
from nucleo.html import limpiar_html
from nutricion.calculos import actividad

from .modelos.estilo_vida import VALIDADOR_RESPUESTAS, EstiloVida, ModoActividad, NivelActividad
from .modelos.examenes import (
    MINUTOS_CURVA,
    ExamenCatalogo,
    ReferenciaExamenPaciente,
    ResultadoExamen,
    TipoResultado,
)
from .modelos.historia_clinica import (
    AntecedenteFamiliar,
    Cirugia,
    CondicionCatalogo,
    CondicionSalud,
    HistoriaClinica,
)
from .modelos.medicamentos import Medicamento, Suplemento
from .modelos.notas import NotaConsulta
from .modelos.signos_vitales import SignosVitales


def _anio_valido(valor):
    if valor is not None and valor > date.today().year:
        raise serializers.ValidationError("El año no puede ser futuro.")
    return valor


# ---------- Nota de la consulta ----------


class NotaConsultaSerializer(ConcurrenciaSerializerMixin, serializers.ModelSerializer):
    class Meta:
        model = NotaConsulta
        fields = ["id", "contenido_html", "version", "actualizado_en"]
        read_only_fields = ["actualizado_en"]

    def validate_contenido_html(self, valor):
        return limpiar_html(valor)


# ---------- 1.1 Signos vitales ----------


class SignosVitalesSerializer(ConcurrenciaSerializerMixin, serializers.ModelSerializer):
    glucosa_capilar = NumeroDecimal(
        max_digits=5,
        decimal_places=1,
        required=False,
        allow_null=True,
        min_value=10,
        max_value=1000,
    )

    class Meta:
        model = SignosVitales
        fields = [
            "id",
            "presion_sistolica",
            "presion_diastolica",
            "glucosa_capilar",
            "frecuencia_cardiaca",
            "otros",
            "version",
            "actualizado_en",
        ]
        read_only_fields = ["actualizado_en"]

    def validate(self, datos):
        sistolica = datos.get(
            "presion_sistolica", getattr(self.instance, "presion_sistolica", None)
        )
        diastolica = datos.get(
            "presion_diastolica", getattr(self.instance, "presion_diastolica", None)
        )
        if sistolica and diastolica and diastolica >= sistolica:
            raise serializers.ValidationError(
                {"presion_diastolica": ["La presión diastólica debe ser menor que la sistólica."]}
            )
        return datos

    def validate_otros(self, valor):
        if not isinstance(valor, dict):
            raise serializers.ValidationError("Debe ser un conjunto de pares nombre y valor.")
        return valor


# ---------- 1.2 Historia clínica ----------


class CirugiaSerializer(serializers.ModelSerializer):
    class Meta:
        model = Cirugia
        fields = ["nombre", "anio"]

    def validate_anio(self, valor):
        return _anio_valido(valor)


class AntecedenteFamiliarSerializer(serializers.ModelSerializer):
    class Meta:
        model = AntecedenteFamiliar
        fields = ["condicion", "parentesco"]


class CondicionSaludSerializer(serializers.ModelSerializer):
    class Meta:
        model = CondicionSalud
        fields = ["condicion", "anio_diagnostico"]

    def validate_anio_diagnostico(self, valor):
        return _anio_valido(valor)


LISTAS_HISTORIA = (
    ("cirugias", Cirugia),
    ("antecedentes_familiares", AntecedenteFamiliar),
    ("condiciones", CondicionSalud),
)


class HistoriaClinicaSerializer(ConcurrenciaSerializerMixin, serializers.ModelSerializer):
    """Las listas, si vienen en el PATCH, reemplazan a las guardadas; si no vienen, no se tocan."""

    cirugias = CirugiaSerializer(many=True, required=False)
    antecedentes_familiares = AntecedenteFamiliarSerializer(many=True, required=False)
    condiciones = CondicionSaludSerializer(many=True, required=False)

    class Meta:
        model = HistoriaClinica
        fields = [
            "id",
            "motivo",
            "antecedentes_personales",
            "cirugias",
            "antecedentes_familiares",
            "condiciones",
            "version",
            "actualizado_en",
        ]
        read_only_fields = ["actualizado_en"]

    def update(self, instance, validated_data):
        listas = {
            nombre: validated_data.pop(nombre)
            for nombre, _ in LISTAS_HISTORIA
            if nombre in validated_data
        }
        with transaction.atomic():
            instancia = super().update(instance, validated_data)
            for nombre, modelo in LISTAS_HISTORIA:
                if nombre not in listas:
                    continue
                getattr(instancia, nombre).all().delete()
                modelo.objects.bulk_create(
                    [
                        modelo(nutricionista=instancia.nutricionista, historia=instancia, **fila)
                        for fila in listas[nombre]
                    ]
                )
        return instancia


class CondicionCatalogoSerializer(serializers.ModelSerializer):
    propia = serializers.SerializerMethodField()

    class Meta:
        model = CondicionCatalogo
        fields = ["id", "nombre", "tipo", "propia"]

    def get_propia(self, condicion) -> bool:
        return condicion.nutricionista_id is not None

    def validate_nombre(self, valor):
        valor = " ".join(valor.split())
        if not valor:
            raise serializers.ValidationError("Escribe un nombre.")
        return valor


# ---------- 1.3 Medicamentos y suplementos ----------


class MedicamentoSerializer(ConcurrenciaSerializerMixin, serializers.ModelSerializer):
    class Meta:
        model = Medicamento
        fields = [
            "id",
            "nombre_generico",
            "marca",
            "dosis",
            "frecuencia",
            "horario",
            "tiempo_uso",
            "version",
        ]


class SuplementoSerializer(ConcurrenciaSerializerMixin, serializers.ModelSerializer):
    class Meta:
        model = Suplemento
        fields = ["id", "tipo", "descripcion", "cantidad", "frecuencia", "tiempo_uso", "version"]


# ---------- 1.5 Estilo de vida ----------


class EstiloVidaSerializer(ConcurrenciaSerializerMixin, serializers.ModelSerializer):
    calculo = serializers.SerializerMethodField()

    class Meta:
        model = EstiloVida
        fields = ["id", "respuestas", "modo", "nivel", "actividades", "calculo", "version"]
        extra_kwargs = {"nivel": {"required": False}}

    def validate_respuestas(self, valor):
        errores = sorted(VALIDADOR_RESPUESTAS.iter_errors(valor), key=lambda e: list(e.path))
        if errores:
            ruta = ".".join(str(p) for p in errores[0].path) or "respuestas"
            raise serializers.ValidationError(f"{ruta}: {errores[0].message}")
        return valor

    def validate_actividades(self, valor):
        if not isinstance(valor, list):
            raise serializers.ValidationError("Debe ser una lista de actividades.")
        for fila in valor:
            if not isinstance(fila, dict) or set(fila) != {"tipo", "horas"}:
                raise serializers.ValidationError("Cada actividad lleva tipo y horas.")
            if not isinstance(fila["tipo"], str) or not fila["tipo"].strip():
                raise serializers.ValidationError("Cada actividad necesita un tipo.")
            try:
                horas = Decimal(str(fila["horas"]))
            except InvalidOperation as error:
                raise serializers.ValidationError("Las horas deben ser un número.") from error
            if not 0 < horas <= actividad.HORAS_DEL_DIA:
                raise serializers.ValidationError("Las horas deben estar entre 0,5 y 24.")
            if not actividad.es_multiplo_de_media_hora(horas):
                raise serializers.ValidationError("Las horas van en pasos de 0,5 (media hora).")
        return valor

    @extend_schema_field(OpenApiTypes.OBJECT)
    def get_calculo(self, estilo) -> dict:
        sexo = estilo.consulta.paciente.sexo
        modo_estandar = estilo.modo == ModoActividad.ESTANDAR
        return {
            **actividad.balance_de_horas(estilo.actividades),
            "factor": actividad.factor(estilo.nivel, sexo) if modo_estandar else None,
            "niveles": [
                {
                    "nivel": n["nivel"],
                    "nombre": n["nombre"],
                    "descripcion": n["descripcion"],
                    "factor": n[f"factor_{sexo}"] if sexo in ("femenino", "masculino") else None,
                }
                for n in actividad.niveles()
            ],
            "mets": [{"actividad": m["actividad"], "met": m["met"]} for m in actividad.mets()],
            "provisional": actividad.PROVISIONAL,
            "pendiente": "P-03",
        }

    def validate_nivel(self, valor):
        if valor and valor not in NivelActividad.values:
            raise serializers.ValidationError("Elige uno de los seis niveles.")
        return valor


# ---------- 1.4 Exámenes ----------


class ExamenCatalogoSerializer(ConcurrenciaSerializerMixin, serializers.ModelSerializer):
    referencia_min = NumeroDecimal(max_digits=12, decimal_places=3, required=False, allow_null=True)
    referencia_max = NumeroDecimal(max_digits=12, decimal_places=3, required=False, allow_null=True)

    class Meta:
        model = ExamenCatalogo
        fields = [
            "id",
            "clave",
            "nombre",
            "unidad",
            "referencia_min",
            "referencia_max",
            "categoria",
            "tipo_resultado",
            "visible",
            "referencia_provisional",
            "version",
        ]
        read_only_fields = ["clave", "referencia_provisional"]

    def _espacio(self):
        return self.context["request"].user.nutricionista

    def validate_nombre(self, valor):
        valor = " ".join(valor.split())
        repetidos = ExamenCatalogo.objects.filter(
            nutricionista=self._espacio(), nombre__iexact=valor
        ).exclude(pk=getattr(self.instance, "pk", None))
        if repetidos.exists():
            raise Conflicto("Ya tienes un examen con ese nombre.", codigo="examen_repetido")
        return valor

    def validate(self, datos):
        minimo = datos.get("referencia_min", getattr(self.instance, "referencia_min", None))
        maximo = datos.get("referencia_max", getattr(self.instance, "referencia_max", None))
        if minimo is not None and maximo is not None and minimo > maximo:
            raise serializers.ValidationError(
                {"referencia_min": ["El mínimo no puede ser mayor que el máximo."]}
            )
        tipo = datos.get("tipo_resultado")
        if (
            self.instance
            and tipo
            and tipo != self.instance.tipo_resultado
            and self.instance.resultados.exists()
        ):
            raise serializers.ValidationError(
                {"tipo_resultado": ["Ya tiene resultados: no se puede cambiar el tipo."]}
            )
        return datos

    def update(self, instance, validated_data):
        if "referencia_min" in validated_data or "referencia_max" in validated_data:
            validated_data["referencia_provisional"] = False  # ya la revisó la nutricionista
        return super().update(instance, validated_data)

    def create(self, validated_data):
        validated_data.pop("version", None)
        return serializers.ModelSerializer.create(self, validated_data)


def referencia_efectiva(paciente, examen) -> dict:
    """La referencia del paciente prevalece sobre la del catálogo (FR-055)."""
    propia = ReferenciaExamenPaciente.objects.filter(paciente=paciente, examen=examen).first()
    if propia:
        return {
            "referencia_min": propia.referencia_min,
            "referencia_max": propia.referencia_max,
            "propia": True,
        }
    return {
        "referencia_min": examen.referencia_min,
        "referencia_max": examen.referencia_max,
        "propia": False,
    }


class ReferenciaPacienteEntrada(serializers.Serializer):
    referencia_min = NumeroDecimal(max_digits=12, decimal_places=3, required=False, allow_null=True)
    referencia_max = NumeroDecimal(max_digits=12, decimal_places=3, required=False, allow_null=True)

    def validate(self, datos):
        minimo, maximo = datos.get("referencia_min"), datos.get("referencia_max")
        if minimo is None and maximo is None:
            raise serializers.ValidationError("Escribe al menos un límite de referencia.")
        if minimo is not None and maximo is not None and minimo > maximo:
            raise serializers.ValidationError(
                {"referencia_min": ["El mínimo no puede ser mayor que el máximo."]}
            )
        return datos


class ExamenesElegidosEntrada(serializers.Serializer):
    examenes = serializers.ListField(child=serializers.UUIDField(), allow_empty=True)


class ResultadoExamenSerializer(serializers.ModelSerializer):
    valor = NumeroDecimal(max_digits=14, decimal_places=3, required=False, allow_null=True)
    referencia_min_usada = NumeroDecimal(max_digits=12, decimal_places=3, read_only=True)
    referencia_max_usada = NumeroDecimal(max_digits=12, decimal_places=3, read_only=True)
    examen = serializers.PrimaryKeyRelatedField(queryset=ExamenCatalogo.objects.all())
    estado = serializers.CharField(read_only=True, allow_null=True)
    estados_curva = serializers.JSONField(read_only=True)
    archivo_url = serializers.SerializerMethodField()

    class Meta:
        model = ResultadoExamen
        fields = [
            "id",
            "examen",
            "consulta",
            "fecha",
            "valor",
            "valores_curva",
            "valor_texto",
            "referencia_min_usada",
            "referencia_max_usada",
            "estado",
            "estados_curva",
            "archivo_url",
            "creado_en",
        ]
        read_only_fields = ["creado_en"]

    def get_fields(self):
        campos = super().get_fields()
        pacientes = self.context.get("paciente")
        if pacientes is not None:
            espacio = pacientes.nutricionista
            campos["examen"].queryset = ExamenCatalogo.objects.filter(nutricionista=espacio)
            campos["consulta"].queryset = campos["consulta"].queryset.filter(paciente=pacientes)
        else:
            campos["examen"].queryset = ExamenCatalogo.objects.none()
            campos["consulta"].queryset = campos["consulta"].queryset.none()
        return campos

    @extend_schema_field(OpenApiTypes.STR)
    def get_archivo_url(self, resultado):
        if not resultado.archivo:
            return None
        servicio = self.context.get("servicio_archivos")
        try:
            return servicio.url_firmada(resultado.archivo) if servicio else None
        except Exception:  # noqa: BLE001 — sin almacenamiento, el resultado igual se muestra
            return None

    def validate_fecha(self, valor):
        if valor > date.today():
            raise serializers.ValidationError("La fecha no puede ser futura.")
        return valor

    def validate(self, datos):
        examen = datos["examen"]
        tipo = examen.tipo_resultado
        valor = datos.get("valor")
        curva = datos.get("valores_curva")
        texto = (datos.get("valor_texto") or "").strip()
        if tipo == TipoResultado.NUMERICO:
            if valor is None:
                raise serializers.ValidationError({"valor": ["Escribe el valor del examen."]})
            if curva is not None or texto:
                raise serializers.ValidationError("Este examen solo lleva un valor numérico.")
        elif tipo == TipoResultado.CURVA:
            datos["valores_curva"] = self._curva(curva)
            if valor is not None or texto:
                raise serializers.ValidationError("Este examen solo lleva los valores de la curva.")
        else:
            if not texto and examen.categoria != "imagen":
                raise serializers.ValidationError({"valor_texto": ["Escribe el resultado."]})
            if valor is not None or curva is not None:
                raise serializers.ValidationError("Este examen solo lleva texto.")
            datos["valor_texto"] = texto
        return datos

    @staticmethod
    def _curva(curva):
        if not isinstance(curva, dict) or not curva:
            raise serializers.ValidationError({"valores_curva": ["Escribe al menos un valor."]})
        limpia = {}
        for minuto, valor in curva.items():
            if str(minuto) not in MINUTOS_CURVA:
                raise serializers.ValidationError(
                    {"valores_curva": [f"Minutos válidos: {', '.join(MINUTOS_CURVA)}."]}
                )
            if valor is None or valor == "":
                continue
            try:
                limpia[str(minuto)] = float(Decimal(str(valor)))
            except InvalidOperation as error:
                raise serializers.ValidationError(
                    {"valores_curva": ["Los valores deben ser números."]}
                ) from error
        if not limpia:
            raise serializers.ValidationError({"valores_curva": ["Escribe al menos un valor."]})
        return limpia

    def create(self, validated_data):
        paciente = self.context["paciente"]
        examen = validated_data["examen"]
        referencia = referencia_efectiva(paciente, examen)
        try:
            with transaction.atomic():
                resultado = ResultadoExamen.objects.create(
                    nutricionista=paciente.nutricionista,
                    paciente=paciente,
                    referencia_min_usada=referencia["referencia_min"],
                    referencia_max_usada=referencia["referencia_max"],
                    **validated_data,
                )
                # Un resultado nuevo vuelve visible el examen para ese paciente (FR-019)
                paciente.examenes.get_or_create(
                    examen=examen, defaults={"nutricionista": paciente.nutricionista}
                )
        except IntegrityError as error:  # pragma: no cover — carrera improbable
            raise Conflicto("No se pudo guardar el resultado.", codigo="conflicto") from error
        return resultado
