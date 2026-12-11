from django.urls import path

from . import views

urlpatterns = [
    path("ingreso/", views.IngresoVista.as_view(), name="auth-ingreso"),
    path("renovar/", views.RenovarVista.as_view(), name="auth-renovar"),
    path("salir/", views.SalirVista.as_view(), name="auth-salir"),
    path("recuperar/", views.RecuperarVista.as_view(), name="auth-recuperar"),
    path(
        "recuperar/confirmar/",
        views.ConfirmarRecuperacionVista.as_view(),
        name="auth-recuperar-confirmar",
    ),
    path(
        "cambiar-contrasena/",
        views.CambiarContrasenaVista.as_view(),
        name="auth-cambiar-contrasena",
    ),
    path("yo/", views.YoVista.as_view(), name="auth-yo"),
]
