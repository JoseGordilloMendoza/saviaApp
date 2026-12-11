"""Consentimiento para tratar datos personales (FR-005, Ley 29733).

El texto legal definitivo está pendiente (P-12). Mientras tanto se guarda la versión
«borrador»: cuando la clienta entregue el texto se sube el número de versión y los
consentimientos ya registrados conservan la versión que aceptaron.
"""

from django.utils import timezone

from .models import Consentimiento, Paciente, QuienOtorga, Tutor

VERSION_TEXTO = "borrador-1"


def registrar(paciente: Paciente, otorgado_por: str, tutor: Tutor | None = None) -> Consentimiento:
    """Deja constancia de quién aceptó, cuándo y qué versión del texto."""
    if otorgado_por == QuienOtorga.TUTOR and tutor is None:
        raise ValueError("El consentimiento del tutor debe indicar al tutor.")
    return Consentimiento.objects.create(
        nutricionista=paciente.nutricionista,
        paciente=paciente,
        otorgado_por=otorgado_por,
        tutor=tutor if otorgado_por == QuienOtorga.TUTOR else None,
        version_texto=VERSION_TEXTO,
        fecha=timezone.now(),
    )
