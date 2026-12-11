from django.apps import AppConfig


class PlanesConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "nutricion.planes"
    label = "planes"
    verbose_name = "Planes de alimentación"
