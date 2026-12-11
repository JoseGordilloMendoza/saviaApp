from django.apps import AppConfig


class AlimentosConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "nutricion.alimentos"
    label = "alimentos"
    verbose_name = "Alimentos y recetas"
