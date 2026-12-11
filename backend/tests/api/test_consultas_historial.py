"""Historial por consulta (FR-050): copia de datos, independencia y autoría de cambios."""

import pytest

from consultas import servicios
from consultas.modelos.estilo_vida import EstiloVida
from consultas.modelos.historia_clinica import HistoriaClinica
from consultas.modelos.medicamentos import Medicamento
from consultas.modelos.notas import NotaConsulta
from consultas.modelos.signos_vitales import SignosVitales
from tests.factories import ConsultaFactory, PacienteFactory


@pytest.fixture
def primera(espacio_a):
    c = espacio_a.consulta
    historia = HistoriaClinica.objects.create(
        nutricionista=c.nutricionista,
        consulta=c,
        motivo="Bajar de peso",
        antecedentes_personales="Alergia al polvo",
    )
    historia.cirugias.create(nutricionista=c.nutricionista, nombre="Cesárea", anio=2015)
    historia.antecedentes_familiares.create(
        nutricionista=c.nutricionista, condicion="Diabetes mellitus tipo 2", parentesco="madre"
    )
    historia.condiciones.create(
        nutricionista=c.nutricionista, condicion="Hipertensión arterial", anio_diagnostico=2020
    )
    EstiloVida.objects.create(
        nutricionista=c.nutricionista, consulta=c, modo="estandar", nivel="activo"
    )
    SignosVitales.objects.create(nutricionista=c.nutricionista, consulta=c, presion_sistolica=130)
    return c


def test_la_consulta_nueva_recibe_el_numero_siguiente(espacio_a, primera):
    nueva = servicios.crear_consulta(paciente=espacio_a.paciente)
    assert (primera.numero, nueva.numero) == (1, 2)


def test_copia_historia_medicamentos_y_estilo_de_vida(espacio_a, primera):
    nueva = servicios.crear_consulta(paciente=espacio_a.paciente)
    historia = HistoriaClinica.objects.get(consulta=nueva)
    assert historia.antecedentes_personales == "Alergia al polvo"
    assert historia.motivo == ""  # el motivo es de cada consulta
    assert [c.nombre for c in historia.cirugias.all()] == ["Cesárea"]
    assert historia.antecedentes_familiares.get().parentesco == "madre"
    assert historia.condiciones.get().anio_diagnostico == 2020
    assert list(nueva.medicamentos.values_list("nombre_generico", flat=True)) == ["Metformina"]
    assert list(nueva.suplementos.values_list("tipo", flat=True)) == ["Vitamina D"]
    assert EstiloVida.objects.get(consulta=nueva).nivel == "activo"


def test_signos_y_nota_no_se_copian(espacio_a, primera):
    nueva = servicios.crear_consulta(paciente=espacio_a.paciente)
    assert not SignosVitales.objects.filter(consulta=nueva).exists()
    assert not NotaConsulta.objects.filter(consulta=nueva).exists()


def test_editar_la_consulta_nueva_no_cambia_la_anterior(espacio_a, primera):
    nueva = servicios.crear_consulta(paciente=espacio_a.paciente)
    r = espacio_a.cliente.get(f"/api/v1/consultas/{nueva.pk}/historia-clinica/")
    r = espacio_a.cliente.patch(
        f"/api/v1/consultas/{nueva.pk}/historia-clinica/",
        {"version": r.data["version"], "condiciones": [], "antecedentes_personales": "Otra cosa"},
        format="json",
    )
    assert r.status_code == 200
    anterior = HistoriaClinica.objects.get(consulta=primera)
    assert anterior.condiciones.count() == 1
    assert anterior.antecedentes_personales == "Alergia al polvo"
    Medicamento.objects.filter(consulta=nueva).update(dosis="otra")
    assert Medicamento.objects.get(consulta=primera).dosis == ""


def test_cada_cambio_guarda_autor_y_fecha(espacio_a, primera):
    r = espacio_a.cliente.get(f"/api/v1/consultas/{primera.pk}/signos-vitales/")
    espacio_a.cliente.patch(
        f"/api/v1/consultas/{primera.pk}/signos-vitales/",
        {"version": r.data["version"], "presion_sistolica": 118},
        format="json",
    )
    ultimo = SignosVitales.history.filter(consulta=primera).first()
    assert ultimo.presion_sistolica == 118
    assert ultimo.history_user == espacio_a.nutricionista.usuario
    assert ultimo.history_date is not None


def test_el_listado_de_consultas_muestra_el_historial_por_numero(espacio_a):
    ConsultaFactory(paciente=espacio_a.paciente)
    r = espacio_a.cliente.get(f"/api/v1/pacientes/{espacio_a.paciente.pk}/consultas/")
    assert [c["numero"] for c in r.data["results"]] == [2, 1]


def test_otro_paciente_no_hereda_datos(espacio_a, primera):
    otro = PacienteFactory(nutricionista=espacio_a.nutricionista)
    nueva = servicios.crear_consulta(paciente=otro)
    assert not HistoriaClinica.objects.filter(consulta=nueva).exists()
    assert nueva.numero == 1
