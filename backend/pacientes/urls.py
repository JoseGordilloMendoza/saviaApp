from django.urls import path

from . import views

urlpatterns = [
    path("pacientes/", views.PacientesVista.as_view(), name="pacientes"),
    path("pacientes/<uuid:pk>/", views.PacienteDetalleVista.as_view(), name="paciente-detalle"),
    path(
        "pacientes/<uuid:pk>/archivar/",
        views.ArchivarPacienteVista.as_view(),
        name="paciente-archivar",
    ),
    path(
        "pacientes/<uuid:pk>/restaurar/",
        views.RestaurarPacienteVista.as_view(),
        name="paciente-restaurar",
    ),
    path(
        "pacientes/<uuid:pk>/nota-permanente/",
        views.NotaPermanenteVista.as_view(),
        name="paciente-nota-permanente",
    ),
    path(
        "pacientes/<uuid:pk>/cuenta-app/",
        views.CuentaAppVista.as_view(),
        name="paciente-cuenta-app",
    ),
    path("etiquetas/", views.EtiquetasVista.as_view(), name="etiquetas"),
    path("etiquetas/<uuid:pk>/", views.EtiquetaDetalleVista.as_view(), name="etiqueta-detalle"),
]
