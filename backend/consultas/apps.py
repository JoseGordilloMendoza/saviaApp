from django.apps import AppConfig


class ConsultasConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "consultas"
    verbose_name = "Consultas"

    def ready(self):
        from . import senales  # noqa: F401
