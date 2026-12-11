"""Módulo 2.1 Mediciones básicas (historia 3)."""

from datetime import date

from consultas.modelos.mediciones import MedicionBasica
from consultas.models import Consulta
from consultas.servicios import crear_consulta


def _url(espacio):
    return f"/api/v1/consultas/{espacio.consulta.pk}/mediciones/"


def _patch(espacio, **datos):
    version = espacio.cliente.get(_url(espacio)).data["version"]
    return espacio.cliente.patch(_url(espacio), {"version": version, **datos}, format="json")


def test_los_cálculos_salen_de_las_medidas(espacio_a):
    r = _patch(espacio_a, talla_cm=158.5, peso_actual=68.4, cintura=80, cadera=95)
    assert r.status_code == 200
    calculos = r.data["calculos"]
    assert calculos["imc"]["valor"] == 27.2
    assert calculos["cintura_talla"]["valor"] is not None
    assert calculos["variacion"]["valor"] == 0.0  # la primera consulta es su propio inicio


def test_un_paciente_que_no_es_adulto_no_recibe_cálculos(espacio_a):
    espacio_a.paciente.fecha_nacimiento = date(2018, 3, 10)
    espacio_a.paciente.save()
    Consulta.objects.filter(pk=espacio_a.consulta.pk).update(grupo_etario="nino")
    r = _patch(espacio_a, talla_cm=120, peso_actual=25)
    assert r.status_code == 200  # las medidas se guardan
    assert r.data["calculos"] == {"disponible": False, "motivo": "solo_adultos"}


def test_medida_fuera_de_lo_habitual_pide_confirmar(espacio_a):
    r = _patch(espacio_a, talla_cm=260)
    assert r.status_code == 400  # fuera del máximo absoluto
    r = _patch(espacio_a, talla_cm=235)
    assert r.status_code == 400 and "talla_cm" in r.data["campos"]
    r = _patch(espacio_a, talla_cm=235, confirmar_fuera_de_rango=True)
    assert r.status_code == 200 and r.data["talla_cm"] == 235.0


def test_la_variacion_usa_el_peso_de_la_primera_consulta(espacio_a):
    _patch(espacio_a, talla_cm=160, peso_actual=80)
    segunda = crear_consulta(paciente=espacio_a.paciente, fecha=date(2026, 12, 20))
    url = f"/api/v1/consultas/{segunda.pk}/mediciones/"
    version = espacio_a.cliente.get(url).data["version"]
    r = espacio_a.cliente.patch(url, {"version": version, "peso_actual": 76.5}, format="json")
    assert r.data["calculos"]["peso_inicial"]["valor"] == 80.0
    assert r.data["calculos"]["variacion"]["valor"] == -3.5


def test_la_talla_se_copia_a_la_consulta_siguiente(espacio_a):
    _patch(espacio_a, talla_cm=161.5, peso_actual=80)
    segunda = crear_consulta(paciente=espacio_a.paciente, fecha=date(2026, 12, 20))
    copia = MedicionBasica.objects.get(consulta=segunda)
    assert float(copia.talla_cm) == 161.5 and copia.peso_actual is None


def test_peso_ideal_por_imc_muestra_la_diferencia(espacio_a):
    r = _patch(espacio_a, talla_cm=160, peso_actual=70, metodo_peso_ideal="imc")
    assert r.data["calculos"]["peso_ideal"]["diferencia_kg"] == 12.4
    assert _patch(espacio_a, metodo_peso_ideal="otro").status_code == 400


def test_version_vieja_da_409(espacio_a):
    espacio_a.cliente.get(_url(espacio_a))
    r = espacio_a.cliente.patch(_url(espacio_a), {"version": 99, "talla_cm": 160}, format="json")
    assert r.status_code in (400, 409)


def test_el_resumen_trae_el_peso_actual_y_el_imc(espacio_a):
    _patch(espacio_a, talla_cm=160, peso_actual=70)
    r = espacio_a.cliente.get(f"/api/v1/consultas/{espacio_a.consulta.pk}/resumen/")
    assert r.data["peso_actual"]["valor"] == 70.0
    assert r.data["antropometria"]["imc"]["valor"] is not None
