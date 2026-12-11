"""Rutas de SAVIA. Contrato: specs/001-gestion-nutricional/contracts/api.md"""

from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/esquema/", SpectacularAPIView.as_view(), name="esquema"),
    path("api/v1/auth/", include("cuentas.urls")),
    path("api/v1/", include("pacientes.urls")),
    path("api/v1/", include("consultas.urls")),
    path("api/v1/", include("nutricion.alimentos.urls")),
    path("api/v1/", include("nutricion.planes.urls")),
]
