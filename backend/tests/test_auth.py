import pytest
from django.core import mail
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from cuentas.models import Rol
from tests.factories import CONTRASENA, NutricionistaFactory, UsuarioFactory

INGRESO = "/api/v1/auth/ingreso/"
RENOVAR = "/api/v1/auth/renovar/"
SALIR = "/api/v1/auth/salir/"
YO = "/api/v1/auth/yo/"
CAMBIAR = "/api/v1/auth/cambiar-contrasena/"
RECUPERAR = "/api/v1/auth/recuperar/"
CONFIRMAR = "/api/v1/auth/recuperar/confirmar/"


@pytest.fixture
def nutri(db):
    return NutricionistaFactory(usuario__correo="Ana@Ejemplo.test")


def ingresar(cliente, correo, contrasena=CONTRASENA):
    return cliente.post(INGRESO, {"correo": correo, "contrasena": contrasena}, format="json")


def test_ingreso_devuelve_tokens_rol_y_perfil(nutri, cliente_anonimo):
    r = ingresar(cliente_anonimo, "ana@ejemplo.test")
    assert r.status_code == 200
    assert r.data["rol"] == "nutricionista"
    assert r.data["acceso"] and r.data["renovacion"]
    assert r.data["usuario"]["nutricionista"]["limite_inferior"] == "80.0"


def test_el_correo_no_distingue_mayusculas(nutri, cliente_anonimo):
    assert ingresar(cliente_anonimo, "ANA@EJEMPLO.TEST").status_code == 200


def test_ingreso_con_clave_mala_da_401_en_espanol(nutri, cliente_anonimo):
    r = ingresar(cliente_anonimo, "ana@ejemplo.test", "otra-clave")
    assert r.status_code == 401
    assert r.data["codigo"] == "sin_sesion"
    assert r.data["mensaje"] == "Correo o contraseña incorrectos."


def test_cuenta_desactivada_no_ingresa(nutri, cliente_anonimo):
    nutri.usuario.activo = False
    nutri.usuario.save()
    assert ingresar(cliente_anonimo, "ana@ejemplo.test").status_code == 401


def test_limite_de_intentos_de_ingreso(nutri, cliente_anonimo):
    codigos = [ingresar(cliente_anonimo, "ana@ejemplo.test", "mala").status_code for _ in range(12)]
    assert codigos[:10] == [401] * 10
    assert 429 in codigos
    r = ingresar(cliente_anonimo, "ana@ejemplo.test", "mala")
    assert r.data["codigo"] == "demasiados_intentos"


def test_yo_pide_sesion_y_devuelve_el_perfil(nutri, cliente_anonimo):
    assert cliente_anonimo.get(YO).status_code == 401
    tokens = ingresar(cliente_anonimo, "ana@ejemplo.test").data
    cliente_anonimo.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['acceso']}")
    r = cliente_anonimo.get(YO)
    assert r.status_code == 200
    assert r.data["correo"] == "ana@ejemplo.test"


def test_token_basura_da_401_con_formato(cliente_anonimo):
    cliente_anonimo.credentials(HTTP_AUTHORIZATION="Bearer basura")
    r = cliente_anonimo.get(YO)
    assert r.status_code == 401
    assert set(r.data) >= {"codigo", "mensaje", "campos"}


def test_renovar_rota_el_token_y_el_viejo_ya_no_sirve(nutri, cliente_anonimo):
    viejo = ingresar(cliente_anonimo, "ana@ejemplo.test").data["renovacion"]
    r = cliente_anonimo.post(RENOVAR, {"renovacion": viejo}, format="json")
    assert r.status_code == 200 and r.data["renovacion"] != viejo
    r2 = cliente_anonimo.post(RENOVAR, {"renovacion": viejo}, format="json")
    assert r2.status_code == 401


def test_salir_invalida_el_token_de_renovacion(nutri, cliente_anonimo):
    renovacion = ingresar(cliente_anonimo, "ana@ejemplo.test").data["renovacion"]
    assert cliente_anonimo.post(SALIR, {"renovacion": renovacion}, format="json").status_code == 204
    assert (
        cliente_anonimo.post(RENOVAR, {"renovacion": renovacion}, format="json").status_code == 401
    )
    # salir dos veces no falla
    assert cliente_anonimo.post(SALIR, {"renovacion": renovacion}, format="json").status_code == 204


def test_duracion_de_los_tokens(nutri):
    token = RefreshToken.for_user(nutri.usuario)
    assert token.lifetime.days == 7
    assert token.access_token.lifetime.total_seconds() == 15 * 60


def test_cambiar_contrasena(nutri, cliente_anonimo):
    tokens = ingresar(cliente_anonimo, "ana@ejemplo.test").data
    cliente_anonimo.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['acceso']}")
    mala = cliente_anonimo.post(
        CAMBIAR, {"contrasena_actual": "x", "contrasena_nueva": "NuevaClave-98765"}, format="json"
    )
    assert mala.status_code == 400 and "contrasena_actual" in mala.data["campos"]
    debil = cliente_anonimo.post(
        CAMBIAR, {"contrasena_actual": CONTRASENA, "contrasena_nueva": "123"}, format="json"
    )
    assert debil.status_code == 400 and "contrasena_nueva" in debil.data["campos"]
    ok = cliente_anonimo.post(
        CAMBIAR,
        {"contrasena_actual": CONTRASENA, "contrasena_nueva": "NuevaClave-98765"},
        format="json",
    )
    assert ok.status_code == 200 and ok.data["acceso"]
    # la sesión anterior se invalidó y la clave nueva funciona
    assert (
        cliente_anonimo.post(
            RENOVAR, {"renovacion": tokens["renovacion"]}, format="json"
        ).status_code
        == 401
    )
    assert ingresar(APIClient(), "ana@ejemplo.test", "NuevaClave-98765").status_code == 200


def test_recuperar_contrasena_con_enlace_de_un_solo_uso(nutri, cliente_anonimo):
    r = cliente_anonimo.post(RECUPERAR, {"correo": "ana@ejemplo.test"}, format="json")
    assert r.status_code == 204 and len(mail.outbox) == 1
    cuerpo = mail.outbox[0].body
    enlace = next(
        p for p in cuerpo.split() if p.startswith("http://portal.test/recuperar/confirmar")
    )
    uid = enlace.split("uid=")[1].split("&")[0]
    token = enlace.split("token=")[1]
    datos = {"uid": uid, "token": token, "contrasena_nueva": "ClaveNueva-24680"}
    assert cliente_anonimo.post(CONFIRMAR, datos, format="json").status_code == 204
    assert ingresar(cliente_anonimo, "ana@ejemplo.test", "ClaveNueva-24680").status_code == 200
    reuso = cliente_anonimo.post(
        CONFIRMAR, {**datos, "contrasena_nueva": "OtraClave-13579"}, format="json"
    )
    assert reuso.status_code == 400 and reuso.data["codigo"] == "enlace_invalido"


def test_recuperar_no_revela_si_el_correo_existe(db, cliente_anonimo):
    r = cliente_anonimo.post(RECUPERAR, {"correo": "nadie@ejemplo.test"}, format="json")
    assert r.status_code == 204 and mail.outbox == []


def test_enlace_con_datos_falsos(cliente_anonimo, nutri):
    datos = {"uid": "xx", "token": "yy", "contrasena_nueva": "ClaveNueva-24680"}
    assert cliente_anonimo.post(CONFIRMAR, datos, format="json").data["codigo"] == "enlace_invalido"


def test_administrador_y_paciente_tambien_ingresan(db, cliente_anonimo):
    for rol in (Rol.ADMINISTRADOR, Rol.PACIENTE, Rol.TUTOR):
        usuario = UsuarioFactory(rol=rol)
        r = ingresar(APIClient(), usuario.correo)
        assert r.status_code == 200 and r.data["rol"] == rol
