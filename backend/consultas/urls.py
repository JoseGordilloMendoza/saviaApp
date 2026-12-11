from django.urls import path

from .vistas import clinicos, dietetica, examenes, intervencion, mediciones
from .vistas.consulta import ConsultaDetalleVista, ConsultasDePacienteVista, TerminarConsultaVista
from .vistas.resumen import ResumenVista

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
    path("consultas/<uuid:consulta_id>/resumen/", ResumenVista.as_view(), name="consulta-resumen"),
    path("consultas/<uuid:consulta_id>/nota/", clinicos.NotaConsultaVista.as_view()),
    path("notas/", clinicos.BuscarNotasVista.as_view(), name="notas-buscar"),
    path("consultas/<uuid:consulta_id>/signos-vitales/", clinicos.SignosVitalesVista.as_view()),
    path("consultas/<uuid:consulta_id>/historia-clinica/", clinicos.HistoriaClinicaVista.as_view()),
    path("condiciones/", clinicos.CondicionesVista.as_view(), name="condiciones"),
    path("consultas/<uuid:consulta_id>/medicamentos/", clinicos.MedicamentosVista.as_view()),
    path(
        "consultas/<uuid:consulta_id>/medicamentos/<uuid:pk>/",
        clinicos.MedicamentoDetalleVista.as_view(),
    ),
    path("consultas/<uuid:consulta_id>/suplementos/", clinicos.SuplementosVista.as_view()),
    path(
        "consultas/<uuid:consulta_id>/suplementos/<uuid:pk>/",
        clinicos.SuplementoDetalleVista.as_view(),
    ),
    path("consultas/<uuid:consulta_id>/estilo-vida/", clinicos.EstiloVidaVista.as_view()),
    path("consultas/<uuid:consulta_id>/mediciones/", mediciones.MedicionesVista.as_view()),
    path(
        "consultas/<uuid:consulta_id>/antecedentes-dieteticos/",
        dietetica.AntecedentesDieteticosVista.as_view(),
    ),
    path("consultas/<uuid:consulta_id>/recordatorio/", dietetica.RecordatorioVista.as_view()),
    path(
        "consultas/<uuid:consulta_id>/recordatorio/items/",
        dietetica.ItemsRecordatorioVista.as_view(),
    ),
    path(
        "consultas/<uuid:consulta_id>/recordatorio/items/<uuid:pk>/",
        dietetica.ItemRecordatorioDetalleVista.as_view(),
    ),
    path(
        "consultas/<uuid:consulta_id>/frecuencia-consumo/",
        dietetica.FrecuenciaConsumoVista.as_view(),
    ),
    path("consultas/<uuid:consulta_id>/diagnostico/", intervencion.DiagnosticoVista.as_view()),
    path(
        "consultas/<uuid:consulta_id>/diagnostico/confirmar/",
        intervencion.ConfirmarDiagnosticoVista.as_view(),
    ),
    path("consultas/<uuid:consulta_id>/requerimiento/", intervencion.RequerimientoVista.as_view()),
    # Exámenes
    path("examenes-catalogo/", examenes.ExamenesCatalogoVista.as_view(), name="examenes-catalogo"),
    path("examenes-catalogo/<uuid:pk>/", examenes.ExamenCatalogoDetalleVista.as_view()),
    path("pacientes/<uuid:paciente_id>/examenes/", examenes.ExamenesDelPacienteVista.as_view()),
    path(
        "pacientes/<uuid:paciente_id>/examenes/<uuid:examen_id>/referencia/",
        examenes.ReferenciaPacienteVista.as_view(),
    ),
    path("pacientes/<uuid:paciente_id>/resultados/", examenes.ResultadosVista.as_view()),
    path(
        "pacientes/<uuid:paciente_id>/resultados/<uuid:resultado_id>/archivo/",
        examenes.ArchivoResultadoVista.as_view(),
    ),
]
