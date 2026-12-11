"""Modelos base: identificador UUID, fechas y contador de versión para ediciones simultáneas."""

import uuid

from django.db import models


class ModeloBase(models.Model):
    """Campos comunes de toda entidad (data-model.md, convenciones)."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    creado_en = models.DateTimeField(auto_now_add=True)
    actualizado_en = models.DateTimeField(auto_now=True)
    # Sube en cada cambio; el PATCH debe enviar la versión leída (research R-06)
    version = models.PositiveIntegerField(default=1, editable=False)

    class Meta:
        abstract = True

    def save(self, *args, **kwargs):
        if not self._state.adding:
            self.version += 1
            campos = kwargs.get("update_fields")
            if campos is not None:
                kwargs["update_fields"] = {*campos, "version", "actualizado_en"}
        super().save(*args, **kwargs)


class EspacioQuerySet(models.QuerySet):
    def de(self, nutricionista):
        """Solo los registros del espacio de esa nutricionista (constitución I)."""
        return self.filter(nutricionista=nutricionista)


class ModeloEspacio(ModeloBase):
    """Entidad privada [T]: pertenece al espacio de una nutricionista y solo ella la ve."""

    nutricionista = models.ForeignKey(
        "cuentas.Nutricionista", on_delete=models.PROTECT, related_name="+"
    )

    objects = EspacioQuerySet.as_manager()

    class Meta:
        abstract = True
