"""Exámenes clínicos (FR-019, FR-055): catálogo del espacio, referencias y resultados."""

from django.db import models
from django.db.models.functions import Lower

from consultas.models import Consulta
from nucleo.historial import historial
from nucleo.modelos import ModeloEspacio
from nutricion.calculos.examenes import estado_valor, estados_curva
from pacientes.models import Paciente

# Minutos de las curvas (FR-055). La clienta dijo 190; falta confirmar si es 180 (P-07).
MINUTOS_CURVA = ("0", "30", "60", "120", "190")


class CategoriaExamen(models.TextChoices):
    BIOQUIMICO = "bioquimico", "Bioquímico"
    IMAGEN = "imagen", "Imagen"
    OTRO = "otro", "Otro"


class TipoResultado(models.TextChoices):
    NUMERICO = "numerico", "Numérico"
    CURVA = "curva", "Curva"
    CUALITATIVO = "cualitativo", "Cualitativo"


class ExamenCatalogo(ModeloEspacio):
    # Identifica el examen estándar del que partió; vacío si lo agregó la nutricionista
    clave = models.CharField(max_length=40, blank=True, default="")
    nombre = models.CharField(max_length=200)
    unidad = models.CharField(max_length=40, blank=True, default="")
    referencia_min = models.DecimalField(max_digits=12, decimal_places=3, null=True, blank=True)
    referencia_max = models.DecimalField(max_digits=12, decimal_places=3, null=True, blank=True)
    categoria = models.CharField(
        max_length=12, choices=CategoriaExamen.choices, default=CategoriaExamen.BIOQUIMICO
    )
    tipo_resultado = models.CharField(
        max_length=12, choices=TipoResultado.choices, default=TipoResultado.NUMERICO
    )
    visible = models.BooleanField(default=True)
    # Verdadero mientras la referencia venga del archivo estándar sin validar (P-07)
    referencia_provisional = models.BooleanField(default=False)

    history = historial()

    class Meta:
        ordering = ["categoria", "nombre"]
        constraints = [
            models.UniqueConstraint(
                Lower("nombre"), "nutricionista", name="examen_unico_por_espacio"
            )
        ]

    def __str__(self):
        return self.nombre


class ReferenciaExamenPaciente(ModeloEspacio):
    """Referencia propia de un paciente: prevalece sobre la del catálogo (FR-055)."""

    paciente = models.ForeignKey(
        Paciente, on_delete=models.CASCADE, related_name="referencias_examen"
    )
    examen = models.ForeignKey(
        ExamenCatalogo, on_delete=models.CASCADE, related_name="referencias_paciente"
    )
    referencia_min = models.DecimalField(max_digits=12, decimal_places=3, null=True, blank=True)
    referencia_max = models.DecimalField(max_digits=12, decimal_places=3, null=True, blank=True)

    history = historial()

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["paciente", "examen"], name="referencia_unica")
        ]


class ExamenPaciente(ModeloEspacio):
    """Exámenes del catálogo que se muestran para un paciente (FR-019)."""

    paciente = models.ForeignKey(Paciente, on_delete=models.CASCADE, related_name="examenes")
    examen = models.ForeignKey(ExamenCatalogo, on_delete=models.CASCADE, related_name="pacientes")

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["paciente", "examen"], name="examen_paciente_unico")
        ]


class ResultadoExamen(ModeloEspacio):
    paciente = models.ForeignKey(Paciente, on_delete=models.CASCADE, related_name="resultados")
    examen = models.ForeignKey(ExamenCatalogo, on_delete=models.PROTECT, related_name="resultados")
    consulta = models.ForeignKey(
        Consulta, on_delete=models.SET_NULL, null=True, blank=True, related_name="resultados"
    )
    fecha = models.DateField()
    valor = models.DecimalField(max_digits=14, decimal_places=3, null=True, blank=True)
    # {"0": 85, "30": 140, ...} con los minutos de MINUTOS_CURVA
    valores_curva = models.JSONField(null=True, blank=True)
    valor_texto = models.TextField(blank=True, default="")
    # Se copian al registrar: cambiar el catálogo después no reescribe resultados viejos
    referencia_min_usada = models.DecimalField(
        max_digits=12, decimal_places=3, null=True, blank=True
    )
    referencia_max_usada = models.DecimalField(
        max_digits=12, decimal_places=3, null=True, blank=True
    )
    archivo = models.CharField(max_length=300, blank=True, default="")

    history = historial()

    class Meta:
        ordering = ["fecha", "creado_en"]

    @property
    def estado(self) -> str | None:
        return estado_valor(self.valor, self.referencia_min_usada, self.referencia_max_usada)

    @property
    def estados_curva(self) -> dict | None:
        if self.valores_curva is None:
            return None
        return estados_curva(
            self.valores_curva, self.referencia_min_usada, self.referencia_max_usada
        )
