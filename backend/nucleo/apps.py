from django.apps import AppConfig
from django.db.models.signals import post_migrate


class NucleoConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "nucleo"
    verbose_name = "Núcleo"

    def ready(self):
        from .rls import activar_rls_tras_migrar

        post_migrate.connect(activar_rls_tras_migrar, dispatch_uid="savia_rls_post_migrate")
