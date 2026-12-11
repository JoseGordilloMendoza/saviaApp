from django.urls import path

from . import views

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
]
