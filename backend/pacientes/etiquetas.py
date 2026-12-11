"""Etiquetas predefinidas: cada espacio nuevo nace con las cinco de FR-009."""

from django.db.models.signals import post_save
from django.dispatch import receiver

from cuentas.models import Nutricionista

from .models import Etiqueta

PREDEFINIDAS = (
    "Control de peso",
    "Paciente clínico",
    "Paciente sano",
    "Paciente fitness",
    "Paciente online",
)


def crear_predefinidas(nutricionista) -> None:
    for nombre in PREDEFINIDAS:
        Etiqueta.objects.get_or_create(
            nutricionista=nutricionista,
            nombre__iexact=nombre,
            defaults={"nombre": nombre},
        )


@receiver(post_save, sender=Nutricionista, dispatch_uid="pacientes.etiquetas_predefinidas")
def al_crear_nutricionista(sender, instance, created, **kwargs):
    if created:
        crear_predefinidas(instance)
