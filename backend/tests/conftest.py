import pytest
from django.core.cache import cache
from rest_framework.test import APIClient

from archivos.servicio import ServicioArchivos
from consultas.modelos.examenes import ExamenCatalogo, ResultadoExamen
from consultas.modelos.historia_clinica import CondicionCatalogo
from consultas.modelos.medicamentos import Medicamento, Suplemento
from consultas.modelos.notas import NotaConsulta
from consultas.modelos.recordatorio import ItemRecordatorio
from cuentas.models import Rol
from nutricion.alimentos.models import Alimento, MedidaCasera
from nutricion.alimentos.recetas import Receta
from nutricion.planes.models import ComidaPlan, ItemPlan, PlanAlimentacion
from pacientes.citas import Cita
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


class ServicioArchivosFalso:
    """Almacenamiento en memoria: las pruebas no tocan Supabase (constitución II)."""

    def __init__(self):
        self.subidos = {}

    def subir(self, *, carpeta, contenido, tipo_mime):
        ServicioArchivos.validar(contenido, tipo_mime)
        ruta = f"{carpeta}/prueba-{len(self.subidos) + 1}"
        self.subidos[ruta] = contenido
        return ruta

    def url_firmada(self, ruta):
        return f"https://firmada.test/{ruta}"

    def borrar(self, ruta):
        self.subidos.pop(ruta, None)


@pytest.fixture(autouse=True)
def almacenamiento_falso(monkeypatch):
    servicio = ServicioArchivosFalso()
    monkeypatch.setattr(ServicioArchivos, "desde_ajustes", classmethod(lambda cls: servicio))
    return servicio


def cliente_de(usuario):
    cliente = APIClient()
    cliente.force_authenticate(user=usuario)
    return cliente


@pytest.fixture
def cliente_anonimo():
    return APIClient()


def _armar_espacio(nombre):
    """Una nutricionista con un paciente, una consulta y un dato de cada módulo."""
    nutri = NutricionistaFactory(nombres=nombre)
    paciente = PacienteFactory(nutricionista=nutri)
    consulta = ConsultaFactory(paciente=paciente)
    examen = ExamenCatalogo.objects.get(nutricionista=nutri, clave="glucosa_ayunas")
    alimento = Alimento.objects.create(
        nutricionista=nutri, nombre=f"Alimento de {nombre}", estado="crudo", energia_kcal=100
    )
    return type(
        "Espacio",
        (),
        {
            "nutricionista": nutri,
            "paciente": paciente,
            "consulta": consulta,
            "etiqueta": Etiqueta.objects.filter(nutricionista=nutri).first(),
            "nota": NotaConsulta.objects.create(
                nutricionista=nutri, consulta=consulta, contenido_html="<p>Nota de prueba</p>"
            ),
            "medicamento": Medicamento.objects.create(
                nutricionista=nutri, consulta=consulta, nombre_generico="Metformina"
            ),
            "suplemento": Suplemento.objects.create(
                nutricionista=nutri, consulta=consulta, tipo="Vitamina D"
            ),
            "condicion": CondicionCatalogo.objects.create(
                nutricionista=nutri, nombre=f"Condición de {nombre}", tipo="enfermedad"
            ),
            "examen": examen,
            "resultado": ResultadoExamen.objects.create(
                nutricionista=nutri,
                paciente=paciente,
                examen=examen,
                fecha="2026-01-05",
                valor=95,
                referencia_min_usada=examen.referencia_min,
                referencia_max_usada=examen.referencia_max,
            ),
            "alimento": alimento,
            "alimento_comun": Alimento.objects.create(
                nutricionista=None, nombre=f"Común de {nombre}", estado="crudo", energia_kcal=50
            ),
            "receta": Receta.objects.create(nutricionista=nutri, nombre=f"Receta de {nombre}"),
            "medida": MedidaCasera.objects.create(nutricionista=nutri, nombre=f"Taza de {nombre}"),
            "cliente": cliente_de(nutri.usuario),
        },
    )


def agregar_planes(espacio):
    """Plan en borrador y plan publicado, en otro paciente para no alterar el historial."""
    nutri = espacio.nutricionista
    otro = PacienteFactory(nutricionista=nutri)
    espacio.plan = PlanAlimentacion.objects.create(
        nutricionista=nutri, consulta=ConsultaFactory(paciente=otro)
    )
    espacio.plan_publicado = PlanAlimentacion.objects.create(
        nutricionista=nutri,
        consulta=ConsultaFactory(paciente=otro),
        estado="publicado",
        limites_semaforo={"inferior": 80, "superior": 120},
    )
    espacio.comida = ComidaPlan.objects.create(
        nutricionista=nutri, plan=espacio.plan, dia=1, tiempo_comida="Desayuno"
    )
    espacio.item = ItemPlan.objects.create(
        nutricionista=nutri,
        comida=espacio.comida,
        tipo="alimento",
        alimento=espacio.alimento,
        nombre="Pan",
        cantidad_g=50,
        nutrientes={"energia_kcal": 120.0},
    )
    espacio.cita = Cita.objects.create(
        nutricionista=nutri,
        paciente=espacio.paciente,
        inicio="2030-02-01T09:00:00-05:00",
        fin="2030-02-01T09:30:00-05:00",
    )
    espacio.item_recordatorio = ItemRecordatorio.objects.create(
        nutricionista=nutri,
        consulta=espacio.consulta,
        tiempo_comida="Desayuno",
        tipo="alimento",
        alimento=espacio.alimento,
        nombre="Pan",
        cantidad_g=50,
        nutrientes={"energia_kcal": 120.0},
    )
    return espacio


@pytest.fixture
def espacio_a(db):
    """Primera nutricionista con un paciente y una consulta."""
    return _armar_espacio("Nutricionista A")


@pytest.fixture
def espacio_b(db):
    """Segunda nutricionista, con su propio paciente y consulta."""
    return _armar_espacio("Nutricionista B")


@pytest.fixture
def tutor(db, espacio_a):
    """Tutor del espacio A, vinculado a un paciente menor."""
    menor = PacienteFactory(nutricionista=espacio_a.nutricionista, fecha_nacimiento="2018-03-10")
    return TutorFactory(nutricionista=espacio_a.nutricionista, pacientes=[menor])


@pytest.fixture
def administrador(db):
    return UsuarioFactory(rol=Rol.ADMINISTRADOR)
