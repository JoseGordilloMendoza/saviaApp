"""Registro de endpoints privados (constitución I, contrato de la API).

Cada endpoint nuevo bajo `/api/v1/` (salvo `auth/`) debe agregarse aquí, o la prueba
`test_todo_endpoint_privado_esta_registrado` falla. Así ninguna historia agrega una ruta sin
pasar por la prueba de acceso cruzado.

Cada entrada dice qué recurso toca y cómo armar la URL con los datos de un espacio:
- `plantilla`: ruta con llaves, por ejemplo `consultas/{consulta}/`.
- `metodos`: métodos que se prueban.
- `alcance`: `nutricionista` (rutas del portal) o `app` (rutas `app/`, para paciente o tutor).
- `coleccion`: ruta sin id (`pacientes/`): no hay recurso ajeno que pedir, así que en vez de
  404 se prueba que la lista solo muestre lo propio
  (ver `test_las_colecciones_solo_listan_lo_propio`).
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class Endpoint:
    plantilla: str
    metodos: tuple[str, ...]
    alcance: str = "nutricionista"
    cuerpo: dict | None = None  # cuerpo válido para POST, PATCH y PUT
    coleccion: bool = False


PACIENTE_NUEVO = {
    "nombres": "Lucía",
    "apellidos": "Prueba Ficticia",
    "fecha_nacimiento": "1992-04-12",
    "sexo": "femenino",
    "dni": "70000001",
    "telefono": "999000222",
    "consentimiento": {"otorgado_por": "paciente"},
}

ENDPOINTS: list[Endpoint] = [
    Endpoint("pacientes/", ("GET", "POST"), cuerpo=PACIENTE_NUEVO, coleccion=True),
    Endpoint("pacientes/{paciente}/", ("GET", "PATCH"), cuerpo={"version": 1, "motivo": "Control"}),
    Endpoint("pacientes/{paciente}/archivar/", ("POST",)),
    Endpoint("pacientes/{paciente}/restaurar/", ("POST",)),
    Endpoint(
        "pacientes/{paciente}/nota-permanente/",
        ("GET", "PUT"),
        cuerpo={"contenido_html": "<p>x</p>"},
    ),
    Endpoint(
        "pacientes/{paciente}/cuenta-app/", ("POST",), cuerpo={"correo": "cuenta@ejemplo.test"}
    ),
    Endpoint("etiquetas/", ("GET", "POST"), cuerpo={"nombre": "Etiqueta nueva"}, coleccion=True),
    Endpoint(
        "etiquetas/{etiqueta}/", ("PATCH", "DELETE"), cuerpo={"version": 1, "nombre": "Renombrada"}
    ),
    Endpoint("pacientes/{paciente}/consultas/", ("GET", "POST"), cuerpo={}),
    Endpoint(
        "consultas/{consulta}/", ("GET", "PATCH"), cuerpo={"version": 1, "fecha": "2026-01-10"}
    ),
    Endpoint("consultas/{consulta}/terminar/", ("POST",)),
]
# Las rutas `app/` (alcance "app") se registran con la historia 6.
