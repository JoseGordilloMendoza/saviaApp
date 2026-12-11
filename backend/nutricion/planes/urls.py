from django.urls import path

from . import views, vistas_app

urlpatterns = [
    path("consultas/<uuid:consulta_id>/planes/", views.PlanesDeConsultaVista.as_view()),
    path("planes/<uuid:pk>/", views.PlanDetalleVista.as_view()),
    path("planes/<uuid:plan_id>/comidas/", views.ComidasDePlanVista.as_view()),
    path("planes/<uuid:plan_id>/publicar/", views.PublicarPlanVista.as_view()),
    path("planes/<uuid:plan_id>/nueva-version/", views.NuevaVersionVista.as_view()),
    path("planes/<uuid:plan_id>/impresion/", views.ImpresionPlanVista.as_view()),
    path("comidas/<uuid:pk>/", views.ComidaDetalleVista.as_view()),
    path("comidas/<uuid:comida_id>/items/", views.ItemsDeComidaVista.as_view()),
    path("items/<uuid:pk>/", views.ItemDetalleVista.as_view()),
    path("configuracion/semaforo/", views.ConfiguracionSemaforoVista.as_view()),
    path("app/pacientes/", vistas_app.PacientesDeAppVista.as_view()),
    path("app/pacientes/<uuid:paciente_id>/inicio/", vistas_app.InicioDeAppVista.as_view()),
    path("app/pacientes/<uuid:paciente_id>/dieta/", vistas_app.DietaDeAppVista.as_view()),
    path(
        "app/pacientes/<uuid:paciente_id>/preparaciones/<uuid:item_id>/",
        vistas_app.PreparacionDeAppVista.as_view(),
    ),
    path(
        "app/pacientes/<uuid:paciente_id>/lista-compras/",
        vistas_app.ListaComprasDeAppVista.as_view(),
    ),
]
