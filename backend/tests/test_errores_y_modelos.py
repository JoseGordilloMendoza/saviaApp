import pytest
from django.db import IntegrityError
from django.utils import timezone

from nucleo.errores import Conflicto
from pacientes.models import Paciente
from tests.factories import (
    ConsentimientoFactory,
    NutricionistaFactory,
    PacienteFactory,
    TutorFactory,
)


def test_formato_de_error_de_validacion(espacio_a):
    r = espacio_a.cliente.patch(
        f"/api/v1/consultas/{espacio_a.consulta.pk}/",
        {"version": 1, "fecha": "no-es-fecha"},
        format="json",
    )
    assert r.status_code == 400
    assert r.data["codigo"] == "datos_invalidos"
    assert r.data["mensaje"] == "Hay datos que corregir."
    assert "fecha" in r.data["campos"]


def test_404_y_405_en_espanol(espacio_a):
    r = espacio_a.cliente.get("/api/v1/consultas/00000000-0000-0000-0000-000000000000/")
    assert r.status_code == 404 and r.data["codigo"] == "no_encontrado"
    r = espacio_a.cliente.delete(f"/api/v1/consultas/{espacio_a.consulta.pk}/")
    assert r.status_code == 405 and r.data["codigo"] == "metodo_no_permitido"


def test_conflicto_lleva_su_codigo_y_datos_extra():
    c = Conflicto("Ya existe", codigo="dni_duplicado", extra={"dato": 1})
    assert c.status_code == 409 and c.detail.code == "dni_duplicado"


def test_modelo_base_sube_la_version_en_cada_cambio(db):
    nutri = NutricionistaFactory()
    assert nutri.version == 1
    nutri.nombres = "Otra"
    nutri.save()
    nutri.refresh_from_db()
    assert nutri.version == 2
    nutri.save(update_fields=["especialidad"])
    nutri.refresh_from_db()
    assert nutri.version == 3


def test_limites_del_semaforo_por_defecto_y_validacion(db):
    n = NutricionistaFactory()
    assert (n.limite_inferior, n.limite_superior) == (80, 120)
    from django.core.exceptions import ValidationError

    n.limite_inferior = 90
    with pytest.raises(ValidationError):
        n.full_clean()
    n.limite_inferior = 85
    n.limite_superior = 110
    with pytest.raises(ValidationError):
        n.full_clean()
    n.limite_superior = 125
    n.full_clean()


def test_dni_unico_dentro_del_espacio_pero_repetible_en_otro(db):
    a, b = NutricionistaFactory(), NutricionistaFactory()
    PacienteFactory(nutricionista=a, dni="12345678")
    PacienteFactory(nutricionista=b, dni="12345678")
    with pytest.raises(IntegrityError):
        PacienteFactory(nutricionista=a, dni="12345678")


def test_paciente_exige_un_medio_de_contacto_y_gestacion_solo_si_femenino(db):
    with pytest.raises(IntegrityError):
        PacienteFactory(telefono="", whatsapp="", correo="")


def test_gestacion_en_hombre_se_rechaza(db):
    with pytest.raises(IntegrityError):
        PacienteFactory(sexo="masculino", gestante=True)


def test_clean_del_paciente_da_mensajes(db):
    from django.core.exceptions import ValidationError

    futuro = timezone.localdate().replace(year=timezone.localdate().year + 1)
    p = Paciente(fecha_nacimiento=futuro, sexo="masculino", gestante=True)
    with pytest.raises(ValidationError) as e:
        p.clean()
    assert {"fecha_nacimiento", "telefono", "gestante"} <= set(e.value.message_dict)


def test_dni_de_8_digitos(db):
    from django.core.exceptions import ValidationError

    p = PacienteFactory.build(dni="123")
    with pytest.raises(ValidationError) as e:
        p.full_clean(exclude=["nutricionista"])
    assert "dni" in e.value.message_dict


def test_consentimiento_del_tutor_exige_tutor(db):
    with pytest.raises(IntegrityError):
        ConsentimientoFactory(otorgado_por="tutor", tutor=None)


def test_tutor_con_varios_menores(db):
    n = NutricionistaFactory()
    m1 = PacienteFactory(nutricionista=n, fecha_nacimiento="2018-01-01")
    m2 = PacienteFactory(nutricionista=n, fecha_nacimiento="2020-01-01")
    t = TutorFactory(nutricionista=n, pacientes=[m1, m2])
    assert t.pacientes.count() == 2
