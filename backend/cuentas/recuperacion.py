"""Recuperar contraseña con un enlace de un solo uso (FR-005, contrato `auth/recuperar/`).

El enlace usa el generador de tokens de Django: vale una hora y deja de servir en cuanto la
contraseña cambia. En local el correo se imprime en la consola.
"""

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode

Usuario = get_user_model()


def enviar_enlace(correo: str) -> bool:
    """Envía el enlace si la cuenta existe y está activa. Devuelve si se envió.

    La vista responde siempre lo mismo para no revelar qué correos tienen cuenta.
    """
    usuario = Usuario.objects.filter(correo=correo.strip().lower(), activo=True).first()
    if usuario is None:
        return False
    uid = urlsafe_base64_encode(force_bytes(usuario.pk))
    token = default_token_generator.make_token(usuario)
    enlace = f"{settings.PORTAL_URL}/recuperar/confirmar?uid={uid}&token={token}"
    send_mail(
        "Recupera tu contraseña de SAVIA",
        "Para elegir una contraseña nueva entra a este enlace (vale una hora y sirve una sola "
        f"vez):\n\n{enlace}\n\nSi no lo pediste, ignora este mensaje.",
        None,
        [usuario.correo],
    )
    return True


def usuario_de_enlace(uid: str, token: str):
    """Devuelve el usuario si el enlace sigue vigente; si no, `None`."""
    try:
        pk = force_str(urlsafe_base64_decode(uid))
        usuario = Usuario.objects.get(pk=pk, activo=True)
    except (TypeError, ValueError, OverflowError, Usuario.DoesNotExist):
        return None
    return usuario if default_token_generator.check_token(usuario, token) else None
