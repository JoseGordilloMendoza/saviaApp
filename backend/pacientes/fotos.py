"""Validación y limpieza de las fotos de perfil antes de almacenarlas."""

import warnings
from io import BytesIO

from PIL import Image, ImageOps
from rest_framework.exceptions import ValidationError

from archivos.servicio import TAMANO_MAXIMO

FORMATOS = {"image/jpeg": "JPEG", "image/png": "PNG", "image/webp": "WEBP"}
PIXELES_MAXIMOS = 25_000_000


def preparar_foto(archivo) -> tuple[bytes, str]:
    if archivo.content_type not in FORMATOS:
        raise ValidationError({"archivo": ["Elige una imagen JPEG, PNG o WebP."]})
    if archivo.size > TAMANO_MAXIMO:
        raise ValidationError({"archivo": ["La foto pesa más de 10 MB."]})
    contenido = archivo.read(TAMANO_MAXIMO + 1)
    if not contenido or len(contenido) > TAMANO_MAXIMO:
        raise ValidationError({"archivo": ["La foto está vacía o supera los 10 MB."]})
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(BytesIO(contenido)) as imagen:
                if imagen.format != FORMATOS[archivo.content_type]:
                    raise ValueError("Formato distinto al declarado")
                if (imagen.width * imagen.height > PIXELES_MAXIMOS
                        or getattr(imagen, "n_frames", 1) != 1):
                    raise ValueError("Dimensiones o animación no admitidas")
                imagen.verify()
            with Image.open(BytesIO(contenido)) as imagen:
                orientada = ImageOps.exif_transpose(imagen)
                tiene_alfa = "A" in orientada.getbands() or "transparency" in orientada.info
                modo = "RGBA" if tiene_alfa and archivo.content_type != "image/jpeg" else "RGB"
                convertida = orientada.convert(modo)
                limpia = Image.new(modo, convertida.size)
                limpia.paste(convertida)
                salida = BytesIO()
                limpia.save(salida, format=FORMATOS[archivo.content_type])
    except (OSError, ValueError, SyntaxError, Image.DecompressionBombError,
            Image.DecompressionBombWarning) as error:
        raise ValidationError(
            {"archivo": ["La imagen no es válida o es demasiado grande."]}
        ) from error
    if salida.tell() > TAMANO_MAXIMO:
        raise ValidationError({"archivo": ["La imagen procesada supera los 10 MB."]})
    return salida.getvalue(), archivo.content_type
