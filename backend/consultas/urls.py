from django.urls import path

from .vistas.consulta import ConsultaDetalleVista, ConsultasDePacienteVista, TerminarConsultaVista

urlpatterns = [
    path(
        "pacientes/<uuid:paciente_id>/consultas/",
        ConsultasDePacienteVista.as_view(),
        name="consultas-del-paciente",
    ),
    path("consultas/<uuid:pk>/", ConsultaDetalleVista.as_view(), name="consulta-detalle"),
    path(
        "consultas/<uuid:pk>/terminar/", TerminarConsultaVista.as_view(), name="consulta-terminar"
    ),
]
