"""Cada espacio nuevo recibe la lista estándar de exámenes (FR-055)."""

from django.db.models.signals import post_save
from django.dispatch import receiver

from cuentas.models import Nutricionista

from .datos_iniciales import cargar_examenes_estandar
from .modelos.examenes import ExamenCatalogo


@receiver(post_save, sender=Nutricionista, dispatch_uid="consultas.examenes_estandar")
def al_crear_nutricionista(sender, instance, created, **kwargs):
    if created:
        cargar_examenes_estandar(ExamenCatalogo, instance)
