from io import StringIO

from django.contrib import admin
from django.core.management import call_command
from django.urls import reverse

from cuentas.models import Nutricionista, Rol, Usuario
from tests.conftest import cliente_de


def test_solo_usuario_y_nutricionista_estan_en_el_panel(db):
    registrados = {m._meta.label for m in admin.site._registry}
    assert "cuentas.Usuario" in registrados and "cuentas.Nutricionista" in registrados
    for prohibido in (
        "pacientes.Paciente",
        "pacientes.Tutor",
        "consultas.Consulta",
        "pacientes.Consentimiento",
    ):
        assert prohibido not in registrados


def test_crear_nutricionista_en_el_panel_crea_su_usuario(client, administrador):
    administrador.is_superuser = True
    administrador.save()
    client.force_login(administrador)
    r = client.post(
        reverse("admin:cuentas_nutricionista_add"),
        {
            "nombres": "Nueva Nutri",
            "especialidad": "Pediatría",
            "contacto": "1",
            "correo": "Nueva@Ejemplo.test",
            "contrasena": "ClaveInicial-77889",
        },
    )
    assert r.status_code == 302, getattr(r, "context", None) and r.context["adminform"].form.errors
    nutri = Nutricionista.objects.get(nombres="Nueva Nutri")
    assert nutri.usuario.correo == "nueva@ejemplo.test" and nutri.usuario.rol == Rol.NUTRICIONISTA
    assert nutri.usuario.check_password("ClaveInicial-77889")


def test_el_panel_solo_deja_entrar_al_administrador(client, db):
    from tests.factories import UsuarioFactory

    nutri = UsuarioFactory(rol=Rol.NUTRICIONISTA)
    client.force_login(nutri)
    assert client.get(reverse("admin:index")).status_code == 302  # lo manda al ingreso


def test_el_administrador_recibe_403_en_la_api_de_pacientes(administrador, espacio_a):
    r = cliente_de(administrador).get(f"/api/v1/pacientes/{espacio_a.paciente.pk}/consultas/")
    assert r.status_code == 403 and r.data["codigo"] == "sin_permiso"


def test_seed_demo_crea_dos_cuentas_y_escribe_las_claves_solo_en_env_demo(db, tmp_path, settings):
    settings.BASE_DIR = tmp_path
    salida = StringIO()
    call_command("seed_demo", stdout=salida)
    assert Usuario.objects.filter(correo__endswith="@demo.savia.test").count() == 2
    contenido = (tmp_path / ".env.demo").read_text(encoding="utf-8")
    assert "NUTRICIONISTA_1_CLAVE=" in contenido and "NUTRICIONISTA_2_CLAVE=" in contenido
    clave = next(
        linea.split("=", 1)[1]
        for linea in contenido.splitlines()
        if linea.startswith("NUTRICIONISTA_1_CLAVE")
    )
    assert Usuario.objects.get(correo="nutricionista1@demo.savia.test").check_password(clave)
    assert clave not in salida.getvalue()  # la clave no se imprime en la consola
    # repetirlo no cambia contraseñas
    call_command("seed_demo", stdout=StringIO())
    assert Usuario.objects.get(correo="nutricionista1@demo.savia.test").check_password(clave)


def test_seed_demo_crea_pacientes_ficticios_sin_duplicar(db, tmp_path, settings):
    from pacientes.models import Paciente

    settings.BASE_DIR = tmp_path
    call_command("seed_demo", stdout=StringIO())
    total = Paciente.objects.count()
    assert total == 7
    menor = Paciente.objects.get(dni="90000005")
    assert menor.tutores.count() == 1
    assert menor.consentimientos.get().otorgado_por == "tutor"
    assert Paciente.objects.get(dni="90000003").etiquetas.count() == 2
    call_command("seed_demo", stdout=StringIO())
    assert Paciente.objects.count() == total


def test_seed_demo_crea_dos_consultas_por_paciente_con_datos_y_no_las_repite(
    db, tmp_path, settings
):
    from consultas.modelos.examenes import ResultadoExamen
    from consultas.modelos.historia_clinica import HistoriaClinica
    from consultas.models import Consulta

    settings.BASE_DIR = tmp_path
    call_command("seed_demo", stdout=StringIO())
    assert Consulta.objects.count() == 14
    assert Consulta.objects.filter(numero=2).count() == 7
    # la segunda consulta copió la historia clínica de la primera
    assert HistoriaClinica.objects.filter(consulta__numero=2).count() == 7
    assert ResultadoExamen.objects.count() == 14
    call_command("seed_demo", stdout=StringIO())
    assert Consulta.objects.count() == 14
