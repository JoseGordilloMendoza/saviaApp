"""Historia 1: registrar y organizar pacientes (T039). Todos los datos son ficticios."""

from datetime import timedelta
from io import BytesIO

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone
from PIL import Image

from cuentas.models import Rol, Usuario
from pacientes.etiquetas import PREDEFINIDAS
from pacientes.models import Consentimiento, Etiqueta, NotaPermanente, Paciente, Tutor
from tests.factories import ConsultaFactory, PacienteFactory, TutorFactory

URL = "/api/v1/pacientes/"


def foto_png():
    salida = BytesIO()
    Image.new("RGB", (4, 4), "green").save(salida, format="PNG")
    return SimpleUploadedFile("foto.png", salida.getvalue(), "image/png")


def test_subir_y_reemplazar_foto_privada(espacio_a, almacenamiento_falso):
    url = f"{URL}{espacio_a.paciente.pk}/foto/"
    respuesta = espacio_a.cliente.post(url, {"archivo": foto_png()}, format="multipart")
    assert respuesta.status_code == 200
    espacio_a.paciente.refresh_from_db()
    anterior = espacio_a.paciente.foto
    assert anterior.startswith(f"pacientes/{espacio_a.paciente.pk}/perfil/")
    assert respuesta.data["foto_url"] == f"https://firmada.test/{anterior}"
    assert anterior in almacenamiento_falso.subidos
    segunda = espacio_a.cliente.post(url, {"archivo": foto_png()}, format="multipart")
    assert segunda.status_code == 200
    espacio_a.paciente.refresh_from_db()
    assert espacio_a.paciente.foto != anterior
    assert anterior in almacenamiento_falso.subidos
    assert espacio_a.paciente.history.filter(foto=anterior).exists()


@pytest.mark.parametrize(
    ("contenido", "tipo"),
    [(b"<html>no es foto</html>", "image/png"), (b"%PDF", "application/pdf"), (b"", "image/jpeg")],
)
def test_foto_invalida_no_cambia_el_paciente(espacio_a, contenido, tipo, almacenamiento_falso):
    archivo = SimpleUploadedFile("archivo", contenido, tipo)
    respuesta = espacio_a.cliente.post(
        f"{URL}{espacio_a.paciente.pk}/foto/", {"archivo": archivo}, format="multipart"
    )
    assert respuesta.status_code == 400
    espacio_a.paciente.refresh_from_db()
    assert not espacio_a.paciente.foto
    assert not almacenamiento_falso.subidos


def test_listado_firma_solo_la_foto_del_espacio(espacio_a, espacio_b):
    espacio_a.paciente.foto = "pacientes/a.png"
    espacio_a.paciente.save()
    espacio_b.paciente.foto = "pacientes/b.png"
    espacio_b.paciente.save()
    respuesta = espacio_a.cliente.get(URL)
    assert respuesta.status_code == 200
    filas = respuesta.data["results"]
    assert [f["id"] for f in filas] == [str(espacio_a.paciente.pk)]
    assert filas[0]["foto_url"] == "https://firmada.test/pacientes/a.png"
    assert "foto" not in filas[0]


def test_fallo_al_firmar_foto_no_impide_listar(espacio_a, almacenamiento_falso, monkeypatch):
    espacio_a.paciente.foto = "pacientes/a.png"
    espacio_a.paciente.save()

    def fallar(_ruta):
        raise RuntimeError("Almacenamiento no disponible")

    monkeypatch.setattr(almacenamiento_falso, "url_firmada", fallar)
    respuesta = espacio_a.cliente.get(URL)
    assert respuesta.status_code == 200
    assert respuesta.data["results"][0]["foto_url"] is None


def adulto(**cambios):
    datos = {
        "nombres": "Ana",
        "apellidos": "Quispe Ficticia",
        "fecha_nacimiento": "1990-06-01",
        "sexo": "femenino",
        "dni": "70000001",
        "telefono": "999000111",
        "consentimiento": {"otorgado_por": "paciente"},
    }
    datos.update(cambios)
    return datos


def menor(**cambios):
    hoy = timezone.localdate()
    datos = adulto(
        nombres="Beto",
        sexo="masculino",
        dni="70000002",
        fecha_nacimiento=str(hoy.replace(year=hoy.year - 10)),
        consentimiento={"otorgado_por": "tutor"},
        tutor={
            "nombres": "Rosa Ficticia",
            "dni": "40000001",
            "parentesco": "madre",
            "telefono": "999222333",
        },
    )
    datos.update(cambios)
    return datos


# ---------- Alta ----------


def test_alta_de_adulto_con_consentimiento(espacio_a):
    r = espacio_a.cliente.post(URL, adulto(), format="json")
    assert r.status_code == 201, r.data
    assert r.data["es_menor"] is False
    assert r.data["estado"] == "activo"
    assert r.data["cumplimiento"] is None
    assert r.data["consentimiento_vigente"]["otorgado_por"] == "paciente"
    paciente = Paciente.objects.get(pk=r.data["id"])
    assert paciente.nutricionista == espacio_a.nutricionista
    assert Consentimiento.objects.filter(paciente=paciente, otorgado_por="paciente").count() == 1


def test_alta_sin_campo_obligatorio_devuelve_400_con_campos(espacio_a):
    datos = adulto()
    del datos["nombres"]
    r = espacio_a.cliente.post(URL, datos, format="json")
    assert r.status_code == 400
    assert r.data["codigo"] == "datos_invalidos"
    assert "nombres" in r.data["campos"]


def test_alta_sin_consentimiento_es_400(espacio_a):
    datos = adulto()
    del datos["consentimiento"]
    r = espacio_a.cliente.post(URL, datos, format="json")
    assert r.status_code == 400
    assert "consentimiento" in r.data["campos"]
    assert not Paciente.objects.filter(nutricionista=espacio_a.nutricionista, dni="70000001")


def test_alta_sin_ningun_contacto_es_400(espacio_a):
    datos = adulto()
    del datos["telefono"]
    r = espacio_a.cliente.post(URL, datos, format="json")
    assert r.status_code == 400
    assert "telefono" in r.data["campos"]


def test_alta_con_fecha_futura_es_400(espacio_a):
    futura = str(timezone.localdate() + timedelta(days=1))
    r = espacio_a.cliente.post(URL, adulto(fecha_nacimiento=futura), format="json")
    assert r.status_code == 400
    assert "fecha_nacimiento" in r.data["campos"]


def test_dni_con_letras_es_400(espacio_a):
    r = espacio_a.cliente.post(URL, adulto(dni="7000A001"), format="json")
    assert r.status_code == 400
    assert "dni" in r.data["campos"]


def test_gestante_solo_si_es_femenino(espacio_a):
    r = espacio_a.cliente.post(URL, adulto(sexo="masculino", gestante=True), format="json")
    assert r.status_code == 400
    assert "gestante" in r.data["campos"]


def test_dni_repetido_en_el_mismo_espacio_es_409(espacio_a):
    assert espacio_a.cliente.post(URL, adulto(), format="json").status_code == 201
    r = espacio_a.cliente.post(URL, adulto(nombres="Otra"), format="json")
    assert r.status_code == 409
    assert r.data["codigo"] == "dni_repetido"
    assert "dni" in r.data["campos"]
    assert (
        Paciente.objects.filter(nutricionista=espacio_a.nutricionista, dni="70000001").count() == 1
    )


def test_mismo_dni_en_otro_espacio_es_201(espacio_a, espacio_b):
    assert espacio_a.cliente.post(URL, adulto(), format="json").status_code == 201
    assert espacio_b.cliente.post(URL, adulto(), format="json").status_code == 201


# ---------- Menores y tutor ----------


def test_alta_de_menor_con_tutor_y_consentimiento_del_tutor(espacio_a):
    r = espacio_a.cliente.post(URL, menor(), format="json")
    assert r.status_code == 201, r.data
    assert r.data["es_menor"] is True
    assert r.data["tutores"][0]["nombres"] == "Rosa Ficticia"
    assert r.data["consentimiento_vigente"]["otorgado_por"] == "tutor"
    consentimiento = Consentimiento.objects.get(paciente_id=r.data["id"])
    assert consentimiento.tutor is not None


def test_menor_sin_tutor_es_400(espacio_a):
    datos = menor()
    del datos["tutor"]
    r = espacio_a.cliente.post(URL, datos, format="json")
    assert r.status_code == 400
    assert "tutor" in r.data["campos"]


def test_menor_con_consentimiento_propio_es_400(espacio_a):
    r = espacio_a.cliente.post(
        URL, menor(consentimiento={"otorgado_por": "paciente"}), format="json"
    )
    assert r.status_code == 400
    assert "consentimiento" in r.data["campos"]


def test_menor_sin_consentimiento_es_400(espacio_a):
    datos = menor()
    del datos["consentimiento"]
    r = espacio_a.cliente.post(URL, datos, format="json")
    assert r.status_code == 400
    assert "consentimiento" in r.data["campos"]


def test_tutor_sin_contacto_es_400(espacio_a):
    datos = menor()
    del datos["tutor"]["telefono"]
    r = espacio_a.cliente.post(URL, datos, format="json")
    assert r.status_code == 400


def test_adulto_no_lleva_tutor(espacio_a):
    datos = adulto(tutor=menor()["tutor"])
    r = espacio_a.cliente.post(URL, datos, format="json")
    assert r.status_code == 400
    assert "tutor" in r.data["campos"]


def test_hermanos_comparten_el_mismo_tutor(espacio_a):
    assert espacio_a.cliente.post(URL, menor(), format="json").status_code == 201
    r = espacio_a.cliente.post(URL, menor(nombres="Carla", dni="70000003"), format="json")
    assert r.status_code == 201
    tutores = Tutor.objects.filter(nutricionista=espacio_a.nutricionista, dni="40000001")
    assert tutores.count() == 1
    assert tutores.first().pacientes.count() == 2


def test_edad_se_calcula_en_anios_y_meses(espacio_a):
    hoy = timezone.localdate()
    nacimiento = hoy.replace(year=hoy.year - 4)
    r = espacio_a.cliente.post(URL, menor(fecha_nacimiento=str(nacimiento)), format="json")
    assert r.status_code == 201
    assert r.data["edad"]["anios"] == 4
    assert r.data["edad"]["meses"] == 0


# ---------- Listado y filtros ----------


def _crear(cliente, **cambios):
    r = cliente.post(URL, adulto(**cambios), format="json")
    assert r.status_code == 201, r.data
    return r.data


def test_listado_trae_las_columnas_del_portal(espacio_a):
    ConsultaFactory(paciente=espacio_a.paciente)
    r = espacio_a.cliente.get(URL)
    assert r.status_code == 200
    fila = r.data["results"][0]
    for clave in ("id", "nombre_completo", "edad", "etiquetas", "cumplimiento", "ultima_consulta"):
        assert clave in fila
    assert fila["cumplimiento"] is None
    assert fila["ultima_consulta"] is not None


def test_listado_sin_consultas_tiene_ultima_consulta_nula(espacio_a):
    r = _crear(espacio_a.cliente)
    fila = next(f for f in espacio_a.cliente.get(URL).data["results"] if f["id"] == r["id"])
    assert fila["ultima_consulta"] is None


def test_buscar_por_nombre_apellido_y_dni(espacio_a):
    _crear(espacio_a.cliente, nombres="Ana", apellidos="Quispe", dni="70000010")
    _crear(espacio_a.cliente, nombres="Luis", apellidos="Mamani", dni="70000011")
    por_nombre = espacio_a.cliente.get(URL, {"q": "ana"}).data["results"]
    assert [f["nombres"] for f in por_nombre] == ["Ana"]
    por_dni = espacio_a.cliente.get(URL, {"q": "70000011"}).data["results"]
    assert [f["nombres"] for f in por_dni] == ["Luis"]
    varias = espacio_a.cliente.get(URL, {"q": "luis mam"}).data["results"]
    assert [f["nombres"] for f in varias] == ["Luis"]


def test_filtrar_por_etiqueta(espacio_a):
    etiqueta = Etiqueta.objects.get(
        nutricionista=espacio_a.nutricionista, nombre="Paciente fitness"
    )
    con = _crear(espacio_a.cliente, dni="70000020", etiquetas=[str(etiqueta.pk)])
    _crear(espacio_a.cliente, dni="70000021")
    r = espacio_a.cliente.get(URL, {"etiqueta": str(etiqueta.pk)})
    assert [f["id"] for f in r.data["results"]] == [con["id"]]
    assert r.data["results"][0]["etiquetas"][0]["nombre"] == "Paciente fitness"


def test_etiqueta_invalida_en_el_filtro_es_400(espacio_a):
    assert espacio_a.cliente.get(URL, {"etiqueta": "no-es-id"}).status_code == 400


def test_etiqueta_de_otro_espacio_no_se_puede_asignar(espacio_a, espacio_b):
    ajena = Etiqueta.objects.filter(nutricionista=espacio_b.nutricionista).first()
    r = espacio_a.cliente.post(URL, adulto(etiquetas=[str(ajena.pk)]), format="json")
    assert r.status_code == 400
    assert "etiquetas" in r.data["campos"]


def test_listado_paginado(espacio_a):
    for _ in range(25):
        PacienteFactory(nutricionista=espacio_a.nutricionista)
    r = espacio_a.cliente.get(URL, {"page_size": 10})
    assert r.data["count"] == 26
    assert len(r.data["results"]) == 10


# ---------- Detalle, edición y estado ----------


def test_detalle_y_edicion_con_version(espacio_a):
    url = f"{URL}{espacio_a.paciente.pk}/"
    assert espacio_a.cliente.get(url).status_code == 200
    r = espacio_a.cliente.patch(url, {"version": 1, "motivo": "Bajar de peso"}, format="json")
    assert r.status_code == 200, r.data
    assert r.data["motivo"] == "Bajar de peso"
    # Con la versión vieja, conflicto
    r = espacio_a.cliente.patch(url, {"version": 1, "motivo": "Otro"}, format="json")
    assert r.status_code == 409
    assert r.data["codigo"] == "version_vieja"


def test_editar_no_permite_dni_de_otro_paciente_del_espacio(espacio_a):
    otro = PacienteFactory(nutricionista=espacio_a.nutricionista, dni="70000099")
    url = f"{URL}{espacio_a.paciente.pk}/"
    r = espacio_a.cliente.patch(url, {"version": 1, "dni": otro.dni}, format="json")
    assert r.status_code == 409
    assert r.data["codigo"] == "dni_repetido"


def test_editar_fecha_para_volverlo_menor_exige_tutor(espacio_a):
    url = f"{URL}{espacio_a.paciente.pk}/"
    hoy = timezone.localdate()
    nueva = str(hoy.replace(year=hoy.year - 5))
    r = espacio_a.cliente.patch(url, {"version": 1, "fecha_nacimiento": nueva}, format="json")
    assert r.status_code == 400
    assert "tutor" in r.data["campos"]


def test_archivar_y_restaurar(espacio_a):
    base = f"{URL}{espacio_a.paciente.pk}/"
    r = espacio_a.cliente.post(base + "archivar/")
    assert r.status_code == 200
    assert r.data["estado"] == "archivado"
    # Ya no sale en el listado por defecto, pero sí con estado=archivado o todos
    assert espacio_a.cliente.get(URL).data["count"] == 0
    assert espacio_a.cliente.get(URL, {"estado": "archivado"}).data["count"] == 1
    assert espacio_a.cliente.get(URL, {"estado": "todos"}).data["count"] == 1
    # Archivar dos veces no falla ni cambia nada
    assert espacio_a.cliente.post(base + "archivar/").status_code == 200
    r = espacio_a.cliente.post(base + "restaurar/")
    assert r.data["estado"] == "activo"
    assert espacio_a.cliente.get(URL).data["count"] == 1
    assert Paciente.objects.filter(pk=espacio_a.paciente.pk).exists()


def test_estado_invalido_en_el_filtro_es_400(espacio_a):
    assert espacio_a.cliente.get(URL, {"estado": "otro"}).status_code == 400


# ---------- Etiquetas ----------


def test_al_crear_una_nutricionista_tiene_las_etiquetas_predefinidas(espacio_a):
    nombres = set(
        Etiqueta.objects.filter(nutricionista=espacio_a.nutricionista).values_list(
            "nombre", flat=True
        )
    )
    assert nombres == set(PREDEFINIDAS)
    assert len(PREDEFINIDAS) == 5


def test_crear_listar_renombrar_y_borrar_etiqueta(espacio_a):
    r = espacio_a.cliente.post("/api/v1/etiquetas/", {"nombre": "  Deportistas  "}, format="json")
    assert r.status_code == 201
    assert r.data["nombre"] == "Deportistas"
    listado = espacio_a.cliente.get("/api/v1/etiquetas/")
    assert len(listado.data) == 6
    url = f"/api/v1/etiquetas/{r.data['id']}/"
    r = espacio_a.cliente.patch(url, {"version": 1, "nombre": "Atletas"}, format="json")
    assert r.status_code == 200
    assert r.data["nombre"] == "Atletas"
    assert espacio_a.cliente.delete(url).status_code == 204


def test_etiqueta_repetida_sin_distinguir_mayusculas_es_409(espacio_a):
    r = espacio_a.cliente.post("/api/v1/etiquetas/", {"nombre": "paciente SANO"}, format="json")
    assert r.status_code == 409
    assert r.data["codigo"] == "etiqueta_repetida"


def test_misma_etiqueta_en_otro_espacio_es_201(espacio_a, espacio_b):
    assert (
        espacio_a.cliente.post(
            "/api/v1/etiquetas/", {"nombre": "Embarazo"}, format="json"
        ).status_code
        == 201
    )
    assert (
        espacio_b.cliente.post(
            "/api/v1/etiquetas/", {"nombre": "Embarazo"}, format="json"
        ).status_code
        == 201
    )


def test_borrar_etiqueta_no_borra_pacientes(espacio_a):
    etiqueta = Etiqueta.objects.get(nutricionista=espacio_a.nutricionista, nombre="Paciente online")
    creado = _crear(espacio_a.cliente, etiquetas=[str(etiqueta.pk)])
    assert espacio_a.cliente.delete(f"/api/v1/etiquetas/{etiqueta.pk}/").status_code == 204
    assert Paciente.objects.filter(pk=creado["id"]).exists()
    assert espacio_a.cliente.get(f"{URL}{creado['id']}/").data["etiquetas"] == []


# ---------- Nota permanente ----------


def test_nota_permanente_vacia_luego_se_guarda_y_se_limpia(espacio_a):
    url = f"{URL}{espacio_a.paciente.pk}/nota-permanente/"
    r = espacio_a.cliente.get(url)
    assert r.status_code == 200
    assert r.data["contenido_html"] == ""
    assert r.data["version"] is None

    r = espacio_a.cliente.put(
        url, {"contenido_html": "<p>Alérgica</p><script>alert(1)</script>"}, format="json"
    )
    assert r.status_code == 200
    assert "<script" not in r.data["contenido_html"]
    assert "Alérgica" in r.data["contenido_html"]
    assert r.data["version"] == 1


def test_nota_permanente_exige_version_y_detecta_conflicto(espacio_a):
    url = f"{URL}{espacio_a.paciente.pk}/nota-permanente/"
    espacio_a.cliente.put(url, {"contenido_html": "<p>uno</p>"}, format="json")
    sin_version = espacio_a.cliente.put(url, {"contenido_html": "<p>dos</p>"}, format="json")
    assert sin_version.status_code == 400
    ok = espacio_a.cliente.put(url, {"contenido_html": "<p>dos</p>", "version": 1}, format="json")
    assert ok.status_code == 200
    assert ok.data["version"] == 2
    viejo = espacio_a.cliente.put(
        url, {"contenido_html": "<p>tres</p>", "version": 1}, format="json"
    )
    assert viejo.status_code == 409
    assert viejo.data["codigo"] == "version_vieja"
    assert viejo.data["version_actual"] == 2
    assert NotaPermanente.objects.filter(paciente=espacio_a.paciente).count() == 1


# ---------- Cuenta de la app ----------


def test_cuenta_app_de_paciente_adulto_muestra_clave_una_vez(espacio_a):
    url = f"{URL}{espacio_a.paciente.pk}/cuenta-app/"
    r = espacio_a.cliente.post(url, {"correo": "Ana@Ejemplo.test"}, format="json")
    assert r.status_code == 201, r.data
    assert r.data["correo"] == "ana@ejemplo.test"
    assert r.data["rol"] == "paciente"
    assert len(r.data["contrasena_temporal"]) >= 10
    assert r["Cache-Control"] == "no-store"
    usuario = Usuario.objects.get(correo="ana@ejemplo.test")
    assert usuario.check_password(r.data["contrasena_temporal"])
    espacio_a.paciente.refresh_from_db()
    assert espacio_a.paciente.usuario_app == usuario
    # El detalle nunca devuelve la contraseña
    detalle = espacio_a.cliente.get(f"{URL}{espacio_a.paciente.pk}/")
    assert detalle.data["tiene_cuenta_app"] is True
    assert "contrasena_temporal" not in detalle.data


def test_reiniciar_cuenta_cambia_la_clave(espacio_a):
    url = f"{URL}{espacio_a.paciente.pk}/cuenta-app/"
    primera = espacio_a.cliente.post(url, {"correo": "ana@ejemplo.test"}, format="json")
    segunda = espacio_a.cliente.post(url, format="json")
    assert segunda.status_code == 200
    assert segunda.data["accion"] == "reiniciada"
    assert segunda.data["contrasena_temporal"] != primera.data["contrasena_temporal"]
    usuario = Usuario.objects.get(correo="ana@ejemplo.test")
    assert usuario.check_password(segunda.data["contrasena_temporal"])
    assert not usuario.check_password(primera.data["contrasena_temporal"])


def test_cuenta_app_sin_correo_conocido_es_400(espacio_a):
    r = espacio_a.cliente.post(f"{URL}{espacio_a.paciente.pk}/cuenta-app/", format="json")
    assert r.status_code == 400
    assert "correo" in r.data["campos"]


def test_cuenta_app_con_correo_de_otra_cuenta_es_409(espacio_a, administrador):
    r = espacio_a.cliente.post(
        f"{URL}{espacio_a.paciente.pk}/cuenta-app/", {"correo": administrador.correo}, format="json"
    )
    assert r.status_code == 409
    assert r.data["codigo"] == "correo_en_uso"


def test_cuenta_app_de_menor_es_del_tutor(espacio_a):
    creado = espacio_a.cliente.post(URL, menor(), format="json").data
    url = f"{URL}{creado['id']}/cuenta-app/"
    r = espacio_a.cliente.post(url, {"correo": "rosa@ejemplo.test"}, format="json")
    assert r.status_code == 201, r.data
    assert r.data["rol"] == Rol.TUTOR
    paciente = Paciente.objects.get(pk=creado["id"])
    assert paciente.usuario_app is None
    assert paciente.tutores.get().usuario_app.correo == "rosa@ejemplo.test"


def test_cuenta_app_de_adulto_no_acepta_tutor(espacio_a):
    tutor = TutorFactory(nutricionista=espacio_a.nutricionista)
    r = espacio_a.cliente.post(
        f"{URL}{espacio_a.paciente.pk}/cuenta-app/",
        {"correo": "x@ejemplo.test", "tutor": str(tutor.pk)},
        format="json",
    )
    assert r.status_code == 400
    assert "tutor" in r.data["campos"]


# ---------- Aislamiento ----------


def test_cada_nutricionista_ve_solo_sus_pacientes(espacio_a, espacio_b):
    _crear(espacio_a.cliente, dni="70000050")
    ids_b = {f["id"] for f in espacio_b.cliente.get(URL).data["results"]}
    assert str(espacio_a.paciente.pk) not in ids_b
    assert espacio_b.cliente.get(f"{URL}{espacio_a.paciente.pk}/").status_code == 404
    assert espacio_b.cliente.get(URL, {"q": "70000050"}).data["count"] == 0
    assert espacio_b.cliente.post(f"{URL}{espacio_a.paciente.pk}/archivar/").status_code == 404


@pytest.mark.parametrize("metodo", ["put", "delete"])
def test_metodos_no_permitidos_en_detalle(espacio_a, metodo):
    r = getattr(espacio_a.cliente, metodo)(f"{URL}{espacio_a.paciente.pk}/")
    assert r.status_code == 405
