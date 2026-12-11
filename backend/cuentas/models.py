"""Cuentas: usuarios con rol y perfil de nutricionista (data-model.md, Cuentas)."""

import uuid
from decimal import Decimal

from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q
from django.utils import timezone

from nucleo.historial import historial
from nucleo.modelos import ModeloBase


class Rol(models.TextChoices):
    ADMINISTRADOR = "administrador", "Administrador"
    NUTRICIONISTA = "nutricionista", "Nutricionista"
    PACIENTE = "paciente", "Paciente"
    TUTOR = "tutor", "Tutor"


class UsuarioManager(BaseUserManager):
    use_in_migrations = True

    def _crear(self, correo, password, **extra):
        if not correo:
            raise ValueError("El correo es obligatorio.")
        usuario = self.model(correo=correo.strip().lower(), **extra)
        usuario.set_password(password)
        usuario.save(using=self._db)
        return usuario

    def create_user(self, correo, password=None, **extra):
        extra.setdefault("rol", Rol.NUTRICIONISTA)
        extra.setdefault("is_superuser", False)
        return self._crear(correo, password, **extra)

    def create_superuser(self, correo, password=None, **extra):
        extra["rol"] = Rol.ADMINISTRADOR
        extra["is_superuser"] = True
        return self._crear(correo, password, **extra)


class Usuario(AbstractBaseUser, PermissionsMixin):
    """Cuenta de ingreso. El correo, único y sin distinguir mayúsculas, es el usuario."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    correo = models.EmailField(unique=True)
    rol = models.CharField(max_length=20, choices=Rol.choices)
    activo = models.BooleanField(default=True)
    creado_en = models.DateTimeField(default=timezone.now, editable=False)

    objects = UsuarioManager()

    USERNAME_FIELD = "correo"
    REQUIRED_FIELDS: list[str] = []

    class Meta:
        verbose_name = "usuario"
        verbose_name_plural = "usuarios"

    def __str__(self):
        return self.correo

    def save(self, *args, **kwargs):
        self.correo = self.correo.strip().lower()
        super().save(*args, **kwargs)

    @property
    def is_active(self):
        return self.activo

    @property
    def is_staff(self):
        """Solo el administrador entra al panel de Django (FR-051)."""
        return self.activo and self.rol == Rol.ADMINISTRADOR


class Nutricionista(ModeloBase):
    """Dueña de un espacio privado. La crea solo el administrador (FR-051)."""

    usuario = models.OneToOneField(Usuario, on_delete=models.PROTECT, related_name="nutricionista")
    nombres = models.CharField(max_length=150)
    especialidad = models.CharField(max_length=150, blank=True)
    contacto = models.CharField(max_length=150, blank=True)
    logo = models.CharField(max_length=255, blank=True, help_text="Ruta en el bucket privado")
    # Límites propios del semáforo de adecuación (FR-037). El rango verde (90 a 110) no cambia.
    limite_inferior = models.DecimalField(
        "límite inferior (gris y amarillo)", max_digits=5, decimal_places=1, default=Decimal("80")
    )
    limite_superior = models.DecimalField(
        "límite superior (rojo suave y rojo intenso)",
        max_digits=5,
        decimal_places=1,
        default=Decimal("120"),
    )

    history = historial()

    class Meta:
        verbose_name = "nutricionista"
        verbose_name_plural = "nutricionistas"
        constraints = [
            models.CheckConstraint(
                condition=Q(limite_inferior__gt=0, limite_inferior__lt=90),
                name="limite_inferior_menor_que_90",
            ),
            models.CheckConstraint(
                condition=Q(limite_superior__gt=110, limite_superior__lte=300),
                name="limite_superior_mayor_que_110",
            ),
        ]

    def __str__(self):
        return self.nombres

    def clean(self):
        errores = {}
        if self.usuario_id and self.usuario.rol != Rol.NUTRICIONISTA:
            errores["usuario"] = "El usuario debe tener el rol nutricionista."
        if self.limite_inferior is not None and not (0 < self.limite_inferior < 90):
            errores["limite_inferior"] = "Debe ser mayor que 0 y menor que 90."
        if self.limite_superior is not None and not (110 < self.limite_superior <= 300):
            errores["limite_superior"] = "Debe ser mayor que 110 y hasta 300."
        if errores:
            raise ValidationError(errores)
