"""Fábricas de prueba. Todos los datos son ficticios (constitución II)."""

from datetime import date

import factory
from django.contrib.auth import get_user_model

from consultas import servicios
from consultas.models import Consulta
from cuentas.models import Nutricionista, Rol
from pacientes.models import Consentimiento, Paciente, Tutor

Usuario = get_user_model()
CONTRASENA = "clave-de-prueba-123"


class UsuarioFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Usuario
        skip_postgeneration_save = True

    correo = factory.Sequence(lambda n: f"usuario{n}@ejemplo.test")
    rol = Rol.NUTRICIONISTA
    password = factory.PostGeneration(
        lambda obj, create, extracted, **kw: obj.set_password(extracted or CONTRASENA)
    )

    @factory.post_generation
    def guardar_contrasena(obj, create, extracted, **kwargs):
        if create:
            obj.save()


class NutricionistaFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Nutricionista

    usuario = factory.SubFactory(UsuarioFactory, rol=Rol.NUTRICIONISTA)
    nombres = factory.Sequence(lambda n: f"Nutricionista Ficticia {n}")
    especialidad = "Nutrición clínica"
    contacto = "999000111"


class PacienteFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Paciente

    nutricionista = factory.SubFactory(NutricionistaFactory)
    nombres = factory.Sequence(lambda n: f"Paciente{n}")
    apellidos = "Prueba Ficticio"
    fecha_nacimiento = date(1990, 5, 15)
    sexo = "femenino"
    dni = factory.Sequence(lambda n: f"{10000000 + n}")
    telefono = "999888777"


class TutorFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Tutor
        skip_postgeneration_save = True

    nutricionista = factory.SubFactory(NutricionistaFactory)
    nombres = factory.Sequence(lambda n: f"Tutor Ficticio {n}")
    dni = factory.Sequence(lambda n: f"{20000000 + n}")
    parentesco = "madre"
    telefono = "999111222"
    usuario_app = factory.SubFactory(UsuarioFactory, rol=Rol.TUTOR)

    @factory.post_generation
    def pacientes(obj, create, extracted, **kwargs):
        if create and extracted:
            obj.pacientes.set(extracted)


class ConsentimientoFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Consentimiento

    paciente = factory.SubFactory(PacienteFactory)
    nutricionista = factory.SelfAttribute("paciente.nutricionista")
    otorgado_por = "paciente"
    version_texto = "prueba-1"


class ConsultaFactory(factory.django.DjangoModelFactory):
    """Crea la consulta con el servicio real, para que tenga su número y su grupo."""

    class Meta:
        model = Consulta

    paciente = factory.SubFactory(PacienteFactory)

    @classmethod
    def _create(cls, model_class, *args, **kwargs):
        return servicios.crear_consulta(paciente=kwargs["paciente"])
