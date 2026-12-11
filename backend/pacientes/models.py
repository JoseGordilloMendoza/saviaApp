"""Pacientes, tutores y consentimiento (data-model.md, Pacientes)."""

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import RegexValidator
from django.db import models
from django.db.models import Q
from django.db.models.functions import Lower
from django.utils import timezone

from nucleo.historial import historial
from nucleo.modelos import ModeloEspacio

validar_dni = RegexValidator(r"^\d{8}$", "El DNI debe tener 8 dígitos.")


class Sexo(models.TextChoices):
    FEMENINO = "femenino", "Femenino"
    MASCULINO = "masculino", "Masculino"


class EstadoPaciente(models.TextChoices):
    ACTIVO = "activo", "Activo"
    ARCHIVADO = "archivado", "Archivado"


class Etiqueta(ModeloEspacio):
    """Etiqueta de organización del espacio (FR-009). Cada espacio nace con cinco predefinidas
    (ver `etiquetas.py`) y puede crear otras."""

    nombre = models.CharField(max_length=50)

    class Meta:
        ordering = ["nombre"]
        constraints = [
            # Único por espacio sin distinguir mayúsculas: «Fitness» y «fitness» son la misma
            models.UniqueConstraint(
                Lower("nombre"), "nutricionista", name="etiqueta_unica_por_espacio"
            ),
        ]

    def __str__(self):
        return self.nombre


class Paciente(ModeloEspacio):
    nombres = models.CharField(max_length=150)
    apellidos = models.CharField(max_length=150)
    fecha_nacimiento = models.DateField()
    sexo = models.CharField(max_length=10, choices=Sexo.choices)
    # Obligatorio por ahora (P-10); único dentro del espacio de la nutricionista
    dni = models.CharField(max_length=8, validators=[validar_dni])
    telefono = models.CharField(max_length=30, blank=True)
    whatsapp = models.CharField(max_length=30, blank=True)
    correo = models.EmailField(blank=True)
    direccion = models.CharField(max_length=255, blank=True)
    distrito = models.CharField(max_length=100, blank=True)
    provincia = models.CharField(max_length=100, blank=True)
    region = models.CharField(max_length=100, blank=True)
    pais = models.CharField(max_length=100, blank=True)
    motivo = models.TextField(blank=True)
    anotaciones = models.TextField(blank=True)
    foto = models.CharField(max_length=255, blank=True, help_text="Ruta en el bucket privado")
    gestante = models.BooleanField(default=False)
    lactancia = models.BooleanField(default=False)
    estado = models.CharField(
        max_length=10, choices=EstadoPaciente.choices, default=EstadoPaciente.ACTIVO
    )
    usuario_app = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="paciente_app",
        help_text="Solo para pacientes de 18 años o más",
    )
    etiquetas = models.ManyToManyField(Etiqueta, related_name="pacientes", blank=True)

    history = historial()

    class Meta:
        ordering = ["apellidos", "nombres"]
        constraints = [
            models.UniqueConstraint(fields=["nutricionista", "dni"], name="dni_unico_por_espacio"),
            models.CheckConstraint(
                condition=Q(telefono__gt="") | Q(whatsapp__gt="") | Q(correo__gt=""),
                name="paciente_con_un_medio_de_contacto",
            ),
            models.CheckConstraint(
                condition=Q(sexo="femenino") | Q(gestante=False, lactancia=False),
                name="gestacion_y_lactancia_solo_si_femenino",
            ),
        ]

    def __str__(self):
        return f"{self.apellidos}, {self.nombres}"

    def clean(self):
        errores = {}
        if self.fecha_nacimiento and self.fecha_nacimiento > timezone.localdate():
            errores["fecha_nacimiento"] = "La fecha de nacimiento no puede ser futura."
        if not (self.telefono or self.whatsapp or self.correo):
            errores["telefono"] = "Registra al menos un medio de contacto."
        if self.sexo != Sexo.FEMENINO and (self.gestante or self.lactancia):
            errores["gestante"] = "Gestación y lactancia solo aplican si el sexo es femenino."
        if errores:
            raise ValidationError(errores)


class Tutor(ModeloEspacio):
    """Responsable de uno o varios pacientes menores de 18 años (FR-053)."""

    nombres = models.CharField(max_length=150)
    dni = models.CharField(max_length=8, validators=[validar_dni])
    parentesco = models.CharField(max_length=50)
    telefono = models.CharField(max_length=30, blank=True)
    correo = models.EmailField(blank=True)
    usuario_app = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="tutor_app",
    )
    pacientes = models.ManyToManyField(Paciente, related_name="tutores", blank=True)

    history = historial()

    class Meta:
        verbose_name_plural = "tutores"
        constraints = [
            models.UniqueConstraint(
                fields=["nutricionista", "dni"], name="dni_tutor_unico_por_espacio"
            ),
            models.CheckConstraint(
                condition=Q(telefono__gt="") | Q(correo__gt=""),
                name="tutor_con_un_medio_de_contacto",
            ),
        ]

    def __str__(self):
        return self.nombres


class QuienOtorga(models.TextChoices):
    PACIENTE = "paciente", "Paciente"
    TUTOR = "tutor", "Tutor"


class Consentimiento(ModeloEspacio):
    """Consentimiento para tratar datos personales (FR-005). Texto legal por definir (P-12)."""

    paciente = models.ForeignKey(Paciente, on_delete=models.PROTECT, related_name="consentimientos")
    otorgado_por = models.CharField(max_length=10, choices=QuienOtorga.choices)
    tutor = models.ForeignKey(
        Tutor, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    version_texto = models.CharField(max_length=30)
    fecha = models.DateTimeField(default=timezone.now)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=Q(otorgado_por="paciente") | Q(tutor__isnull=False),
                name="consentimiento_del_tutor_indica_tutor",
            ),
        ]


class NotaPermanente(ModeloEspacio):
    """Nota del paciente visible en todas sus consultas (FR-014). Una por paciente."""

    paciente = models.OneToOneField(
        Paciente, on_delete=models.PROTECT, related_name="nota_permanente"
    )
    # Se limpia en la API con `nucleo.html.limpiar_html` (research R-13)
    contenido_html = models.TextField(blank=True)

    history = historial()

    def __str__(self):
        return f"Nota permanente de {self.paciente}"


from . import citas  # noqa: E402, F401  (registra el modelo Cita)
