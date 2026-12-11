import pytest
from rest_framework.exceptions import ValidationError

from archivos.servicio import TAMANO_MAXIMO, ServicioArchivos


class _Almacen:
    def __init__(self):
        self.subidos = []

    def from_(self, bucket):
        self.bucket = bucket
        return self

    def upload(self, ruta, contenido, opciones):
        self.subidos.append((ruta, contenido, opciones))

    def create_signed_url(self, ruta, segundos):
        self.segundos = segundos
        return {"signedURL": f"https://firmada.test/{ruta}?t=1"}

    def remove(self, rutas):
        self.borrados = rutas


class _Cliente:
    def __init__(self):
        self.storage = _Almacen()


@pytest.fixture
def servicio():
    return ServicioArchivos(_Cliente())


def test_sube_a_bucket_privado_con_ruta_unica(servicio):
    ruta = servicio.subir(carpeta="fotos", contenido=b"datos", tipo_mime="image/png")
    assert ruta.startswith("fotos/") and ruta.endswith(".png")
    assert servicio.cliente.storage.bucket == "savia-archivos"
    assert servicio.cliente.storage.subidos[0][2]["content-type"] == "image/png"


@pytest.mark.parametrize("tipo", ["image/jpeg", "image/png", "image/webp", "application/pdf"])
def test_acepta_los_tipos_permitidos(servicio, tipo):
    servicio.subir(carpeta="x", contenido=b"1", tipo_mime=tipo)


@pytest.mark.parametrize("tipo", ["image/gif", "text/html", "application/zip"])
def test_rechaza_otros_tipos(servicio, tipo):
    with pytest.raises(ValidationError):
        servicio.subir(carpeta="x", contenido=b"1", tipo_mime=tipo)


def test_rechaza_mas_de_10_mb_y_vacios(servicio):
    with pytest.raises(ValidationError):
        servicio.subir(
            carpeta="x", contenido=b"0" * (TAMANO_MAXIMO + 1), tipo_mime="application/pdf"
        )
    with pytest.raises(ValidationError):
        servicio.subir(carpeta="x", contenido=b"", tipo_mime="application/pdf")
    servicio.subir(carpeta="x", contenido=b"0" * TAMANO_MAXIMO, tipo_mime="application/pdf")


def test_url_firmada_de_10_minutos(servicio):
    url = servicio.url_firmada("fotos/a.png")
    assert url.startswith("https://firmada.test/fotos/a.png")
    assert servicio.cliente.storage.segundos == 600
