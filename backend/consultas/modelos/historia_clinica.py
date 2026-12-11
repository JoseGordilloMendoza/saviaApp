"""Módulo 1.2 Historia clínica (FR-016, FR-017), con copia desde la consulta anterior."""

from django.core.validators import MinValueValidator
from django.db import models
from django.db.models.functions import Lower

from consultas.models import Consulta
from consultas.servicios import copia_desde_anterior
from nucleo.historial import historial
from nucleo.modelos import ModeloBase, ModeloEspacio


class TipoCondicion(models.TextChoices):
    ENFERMEDAD = "enfermedad", "Enfermedad"
    CIRUGIA = "cirugía", "Cirugía"


class CondicionCatalogo(ModeloBase):
    """Sugerencias del autocompletado. Sin nutricionista = lista común (P-16)."""

    nutricionista = models.ForeignKey(
        "cuentas.Nutricionista",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="+",
    )
    nombre = models.CharField(max_length=200)
    tipo = models.CharField(max_length=12, choices=TipoCondicion.choices)

    class Meta:
        ordering = ["nombre"]
        constraints = [
            models.UniqueConstraint(
                Lower("nombre"),
                "tipo",
                "nutricionista",
                name="condicion_unica_por_espacio",
            )
        ]

    def __str__(self):
        return self.nombre


class HistoriaClinica(ModeloEspacio):
    consulta = models.OneToOneField(Consulta, on_delete=models.CASCADE, related_name="historia")
    motivo = models.TextField(blank=True, default="")
    antecedentes_personales = models.TextField(blank=True, default="")

    history = historial()

    class Meta:
        verbose_name_plural = "historias clínicas"


class Parentesco(models.TextChoices):
    MADRE = "madre", "Madre"
    PADRE = "padre", "Padre"
    HERMANO = "hermano/a", "Hermano/a"
    TIO = "tío/a", "Tío/a"
    PRIMO = "primo/a", "Primo/a"
    ABUELO = "abuelo/a", "Abuelo/a"


class Cirugia(ModeloEspacio):
    historia = models.ForeignKey(HistoriaClinica, on_delete=models.CASCADE, related_name="cirugias")
    nombre = models.CharField(max_length=200)
    anio = models.PositiveSmallIntegerField(
        null=True, blank=True, validators=[MinValueValidator(1900)]
    )

    history = historial()

    class Meta:
        ordering = ["creado_en", "pk"]


class AntecedenteFamiliar(ModeloEspacio):
    historia = models.ForeignKey(
        HistoriaClinica, on_delete=models.CASCADE, related_name="antecedentes_familiares"
    )
    condicion = models.CharField(max_length=200)
    parentesco = models.CharField(max_length=12, choices=Parentesco.choices)

    history = historial()

    class Meta:
        ordering = ["creado_en", "pk"]


class CondicionSalud(ModeloEspacio):
    historia = models.ForeignKey(
        HistoriaClinica, on_delete=models.CASCADE, related_name="condiciones"
    )
    condicion = models.CharField(max_length=200)
    anio_diagnostico = models.PositiveSmallIntegerField(
        null=True, blank=True, validators=[MinValueValidator(1900)]
    )

    history = historial()

    class Meta:
        ordering = ["creado_en", "pk"]
        verbose_name_plural = "condiciones de salud"


@copia_desde_anterior("historia_clinica")
def copiar_historia_clinica(anterior: Consulta, nueva: Consulta) -> None:
    """La consulta nueva parte de los últimos antecedentes; editarlos no toca la anterior."""
    origen = HistoriaClinica.objects.filter(consulta=anterior).first()
    if origen is None:
        return
    copia = HistoriaClinica.objects.create(
        nutricionista=nueva.nutricionista,
        consulta=nueva,
        motivo="",  # el motivo es de cada consulta
        antecedentes_personales=origen.antecedentes_personales,
    )
    for cirugia in origen.cirugias.all():
        Cirugia.objects.create(
            nutricionista=nueva.nutricionista,
            historia=copia,
            nombre=cirugia.nombre,
            anio=cirugia.anio,
        )
    for fila in origen.antecedentes_familiares.all():
        AntecedenteFamiliar.objects.create(
            nutricionista=nueva.nutricionista,
            historia=copia,
            condicion=fila.condicion,
            parentesco=fila.parentesco,
        )
    for fila in origen.condiciones.all():
        CondicionSalud.objects.create(
            nutricionista=nueva.nutricionista,
            historia=copia,
            condicion=fila.condicion,
            anio_diagnostico=fila.anio_diagnostico,
        )
