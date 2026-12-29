from django.urls import path

from . import views

urlpatterns = [
    path("alimentos/", views.AlimentosVista.as_view(), name="alimentos"),
    path("alimentos/grupos/", views.AlimentoGruposVista.as_view(), name="alimentos-grupos"),
    path("alimentos/<uuid:pk>/", views.AlimentoDetalleVista.as_view()),
    path("alimentos/<uuid:pk>/factor-propio/", views.FactorPropioVista.as_view()),
    path("alimentos/<uuid:pk>/rendimiento-propio/", views.RendimientoPropioVista.as_view()),
    path("medidas-caseras/", views.MedidasCaserasVista.as_view()),
    path("medidas-caseras/<uuid:pk>/", views.MedidaCaseraDetalleVista.as_view()),
    path("recetas/", views.RecetasVista.as_view(), name="recetas"),
    path("recetas/<uuid:pk>/", views.RecetaDetalleVista.as_view()),
]
