"""Consulta: una atención de un paciente, con su número y su grupo etario (FR-050, FR-052)."""

from django.db import models

from nucleo.historial import historial
from nucleo.modelos import ModeloEspacio
from nutricion.calculos.edad import ETIQUETAS_GRUPO, GrupoEtario
from pacientes.models import Paciente


class EstadoConsulta(models.TextChoices):
    ABIERTA = "abierta", "Abierta"
    TERMINADA = "terminada", "Terminada"


class Consulta(ModeloEspacio):
    paciente = models.ForeignKey(Paciente, on_delete=models.PROTECT, related_name="consultas")
    # Correlativo por paciente: empieza en 1 (FR-050)
    numero = models.PositiveIntegerField()
    fecha = models.DateField()
    inicio = models.DateTimeField()
    fin = models.DateTimeField(null=True, blank=True)
    # Calculado al crearla y guardado: cada consulta conserva el grupo que tenía (FR-052)
    grupo_etario = models.CharField(
        max_length=20, choices=[(g.value, ETIQUETAS_GRUPO[g]) for g in GrupoEtario]
    )
    # Ambas siguen editables; cada cambio queda en el historial
    estado = models.CharField(
        max_length=10, choices=EstadoConsulta.choices, default=EstadoConsulta.ABIERTA
    )

    history = historial()

    class Meta:
        ordering = ["-numero"]
        constraints = [
            models.UniqueConstraint(
                fields=["paciente", "numero"], name="numero_unico_por_paciente"
            ),
        ]

    def __str__(self):
        return f"Consulta {self.numero} de {self.paciente}"

    @property
    def duracion_segundos(self):
        """Duración = fin menos inicio (FR-013); `None` mientras siga abierta."""
        return int((self.fin - self.inicio).total_seconds()) if self.fin else None


# Módulos de la consulta: se importan al final porque dependen de `Consulta`.
from .modelos import (  # noqa: E402, F401
    antecedentes_dieteticos,
    diagnostico,
    estilo_vida,
    examenes,
    frecuencia,
    historia_clinica,
    medicamentos,
    mediciones,
    notas,
    recordatorio,
    signos_vitales,
)
