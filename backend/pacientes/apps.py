from django.apps import AppConfig


class PacientesConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "pacientes"
    verbose_name = "Pacientes"

    def ready(self):
        from . import etiquetas  # noqa: F401  (conecta la señal de etiquetas predefinidas)
