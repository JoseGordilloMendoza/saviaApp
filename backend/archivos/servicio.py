"""Archivos en Supabase Storage (bucket privado `savia-archivos`).

Solo la API usa las credenciales de Supabase (constitución II). Los archivos nunca son
públicos: se entregan con una URL firmada que vale 10 minutos.
"""

import uuid
from dataclasses import dataclass

from django.conf import settings
from rest_framework.exceptions import ValidationError

TIPOS_PERMITIDOS = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "application/pdf": ".pdf",
}
TAMANO_MAXIMO = 10 * 1024 * 1024  # 10 MB
SEGUNDOS_URL_FIRMADA = 10 * 60


@dataclass
class ServicioArchivos:
    cliente: object
    bucket: str = "savia-archivos"

    @classmethod
    def desde_ajustes(cls) -> "ServicioArchivos":
        from supabase import create_client

        if not (settings.SUPABASE_URL and settings.SUPABASE_SERVICE_KEY):
            raise RuntimeError("Faltan SUPABASE_URL y SUPABASE_SERVICE_KEY en el entorno.")
        cliente = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_KEY)
        return cls(cliente, settings.SUPABASE_BUCKET)

    @staticmethod
    def validar(contenido: bytes, tipo_mime: str) -> None:
        if tipo_mime not in TIPOS_PERMITIDOS:
            raise ValidationError(
                {"archivo": ["Solo se aceptan imágenes JPEG, PNG o WebP y archivos PDF."]}
            )
        if len(contenido) > TAMANO_MAXIMO:
            raise ValidationError({"archivo": ["El archivo pesa más de 10 MB."]})
        if not contenido:
            raise ValidationError({"archivo": ["El archivo está vacío."]})

    def subir(self, *, carpeta: str, contenido: bytes, tipo_mime: str) -> str:
        """Sube el archivo y devuelve su ruta en el bucket (se guarda en la base de datos)."""
        self.validar(contenido, tipo_mime)
        ruta = f"{carpeta.strip('/')}/{uuid.uuid4()}{TIPOS_PERMITIDOS[tipo_mime]}"
        self.cliente.storage.from_(self.bucket).upload(
            ruta, contenido, {"content-type": tipo_mime, "upsert": "false"}
        )
        return ruta

    def url_firmada(self, ruta: str) -> str:
        """URL temporal (10 minutos) para ver el archivo."""
        respuesta = self.cliente.storage.from_(self.bucket).create_signed_url(
            ruta, SEGUNDOS_URL_FIRMADA
        )
        return respuesta["signedURL"]

    def borrar(self, ruta: str) -> None:
        self.cliente.storage.from_(self.bucket).remove([ruta])
