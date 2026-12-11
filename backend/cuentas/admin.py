"""Panel de administración: solo `Usuario` y `Nutricionista` (FR-051).

El administrador crea cuentas de nutricionista y nada más: no se registra ningún modelo de
pacientes, así que no puede ver ni modificar sus datos.
"""

from django import forms
from django.contrib import admin
from django.contrib.auth import password_validation
from django.contrib.auth.models import Group
from django.db import transaction

from .models import Nutricionista, Rol, Usuario

admin.site.unregister(Group)
admin.site.site_header = "SAVIA · administración de cuentas"
admin.site.site_title = "SAVIA"


class NutricionistaCrearForm(forms.ModelForm):
    """Crear una nutricionista crea también su usuario de ingreso."""

    correo = forms.EmailField(help_text="Será su usuario de ingreso.")
    contrasena = forms.CharField(
        label="Contraseña inicial",
        widget=forms.PasswordInput,
        help_text="Debe cambiarla al ingresar.",
    )

    class Meta:
        model = Nutricionista
        fields = ("nombres", "especialidad", "contacto")

    def clean_correo(self):
        correo = self.cleaned_data["correo"].strip().lower()
        if Usuario.objects.filter(correo=correo).exists():
            raise forms.ValidationError("Ya existe una cuenta con ese correo.")
        return correo

    def clean_contrasena(self):
        valor = self.cleaned_data["contrasena"]
        password_validation.validate_password(valor)
        return valor

    @transaction.atomic
    def save(self, commit=True):
        usuario = Usuario.objects.create_user(
            self.cleaned_data["correo"], self.cleaned_data["contrasena"], rol=Rol.NUTRICIONISTA
        )
        self.instance.usuario = usuario
        return super().save(commit)


@admin.register(Nutricionista)
class NutricionistaAdmin(admin.ModelAdmin):
    list_display = ("nombres", "especialidad", "correo_ingreso", "activa")
    search_fields = ("nombres", "usuario__correo")
    readonly_fields = ("usuario", "limite_inferior", "limite_superior")
    fields = (
        "usuario",
        "nombres",
        "especialidad",
        "contacto",
        "limite_inferior",
        "limite_superior",
    )

    @admin.display(description="Correo")
    def correo_ingreso(self, obj):
        return obj.usuario.correo

    @admin.display(description="Activa", boolean=True)
    def activa(self, obj):
        return obj.usuario.activo

    def get_form(self, request, obj=None, **kwargs):
        if obj is None:
            return NutricionistaCrearForm
        return super().get_form(request, obj, **kwargs)

    def get_fields(self, request, obj=None):
        if obj is None:
            return ("nombres", "especialidad", "contacto", "correo", "contrasena")
        return self.fields

    def get_readonly_fields(self, request, obj=None):
        return () if obj is None else self.readonly_fields

    def has_delete_permission(self, request, obj=None):
        return False  # se desactiva la cuenta; no se borra (constitución V)


class UsuarioForm(forms.ModelForm):
    nueva_contrasena = forms.CharField(
        label="Poner contraseña nueva",
        required=False,
        widget=forms.PasswordInput,
        help_text="Déjala vacía para no cambiarla.",
    )

    class Meta:
        model = Usuario
        fields = ("correo", "activo")

    def clean_nueva_contrasena(self):
        valor = self.cleaned_data["nueva_contrasena"]
        if valor:
            password_validation.validate_password(valor, self.instance)
        return valor

    def save(self, commit=True):
        usuario = super().save(commit=False)
        if self.cleaned_data.get("nueva_contrasena"):
            usuario.set_password(self.cleaned_data["nueva_contrasena"])
        if commit:
            usuario.save()
        return usuario


@admin.register(Usuario)
class UsuarioAdmin(admin.ModelAdmin):
    form = UsuarioForm
    list_display = ("correo", "rol", "activo", "last_login")
    list_filter = ("rol", "activo")
    search_fields = ("correo",)
    readonly_fields = ("rol", "last_login")
    fields = ("correo", "rol", "activo", "nueva_contrasena", "last_login")

    def has_add_permission(self, request):
        return False  # las cuentas nacen al crear la nutricionista

    def has_delete_permission(self, request, obj=None):
        return False
