import pytest
from django.core.cache import cache
from rest_framework.test import APIClient

from cuentas.models import Rol
from pacientes.models import Etiqueta

from .factories import (
    ConsultaFactory,
    NutricionistaFactory,
    PacienteFactory,
    TutorFactory,
    UsuarioFactory,
)


@pytest.fixture(autouse=True)
def limpiar_cache():
    """Los límites de intentos usan la caché: cada prueba parte de cero."""
    cache.clear()


def cliente_de(usuario):
    cliente = APIClient()
    cliente.force_authenticate(user=usuario)
    return cliente


@pytest.fixture
def cliente_anonimo():
    return APIClient()


@pytest.fixture
def espacio_a(db):
    """Primera nutricionista con un paciente y una consulta."""
    nutri = NutricionistaFactory(nombres="Nutricionista A")
    paciente = PacienteFactory(nutricionista=nutri)
    consulta = ConsultaFactory(paciente=paciente)
    return type(
        "Espacio",
        (),
        {
            "nutricionista": nutri,
            "paciente": paciente,
            "consulta": consulta,
            "etiqueta": Etiqueta.objects.filter(nutricionista=nutri).first(),
            "cliente": cliente_de(nutri.usuario),
        },
    )


@pytest.fixture
def espacio_b(db):
    """Segunda nutricionista, con su propio paciente y consulta."""
    nutri = NutricionistaFactory(nombres="Nutricionista B")
    paciente = PacienteFactory(nutricionista=nutri)
    consulta = ConsultaFactory(paciente=paciente)
    return type(
        "Espacio",
        (),
        {
            "nutricionista": nutri,
            "paciente": paciente,
            "consulta": consulta,
            "etiqueta": Etiqueta.objects.filter(nutricionista=nutri).first(),
            "cliente": cliente_de(nutri.usuario),
        },
    )


@pytest.fixture
def tutor(db, espacio_a):
    """Tutor del espacio A, vinculado a un paciente menor."""
    menor = PacienteFactory(nutricionista=espacio_a.nutricionista, fecha_nacimiento="2018-03-10")
    return TutorFactory(nutricionista=espacio_a.nutricionista, pacientes=[menor])


@pytest.fixture
def administrador(db):
    return UsuarioFactory(rol=Rol.ADMINISTRADOR)
