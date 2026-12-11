"""Configuración para las pruebas: base de datos en memoria y sin servicios externos."""

import os

os.environ.setdefault("DJANGO_SECRET_KEY", "clave-solo-para-pruebas-de-al-menos-32-bytes")
# Las pruebas no dependen del archivo .env de cada persona ni tocan Supabase
os.environ["DATABASE_URL"] = ""
os.environ["DJANGO_DEBUG"] = "false"
os.environ["CORS_ALLOWED_ORIGINS"] = ""

from .settings import *  # noqa: E402, F403

DEBUG = False
DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}}
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
SECURE_SSL_REDIRECT = False
SESSION_COOKIE_SECURE = False
CSRF_COOKIE_SECURE = False
PORTAL_URL = "http://portal.test"
ALLOWED_HOSTS = ["testserver", "localhost"]
CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
