"""Registro de endpoints privados (constitución I, contrato de la API).

Cada endpoint nuevo bajo `/api/v1/` (salvo `auth/`) debe agregarse aquí, o la prueba
`test_todo_endpoint_privado_esta_registrado` falla. Así ninguna historia agrega una ruta sin
pasar por la prueba de acceso cruzado.

Cada entrada dice qué recurso toca y cómo armar la URL con los datos de un espacio:
- `plantilla`: ruta con llaves, por ejemplo `consultas/{consulta}/`.
- `metodos`: métodos que se prueban.
- `alcance`: `nutricionista` (rutas del portal) o `app` (rutas `app/`, para paciente o tutor).
- `compartida`: la colección mezcla filas comunes con las propias (p. ej. `condiciones/`).
- `multipart`: el cuerpo es un archivo de prueba.
- `coleccion`: ruta sin id (`pacientes/`): no hay recurso ajeno que pedir, así que en vez de
  404 se prueba que la lista solo muestre lo propio
  (ver `test_las_colecciones_solo_listan_lo_propio`).
"""

from collections.abc import Callable
from dataclasses import dataclass


@dataclass(frozen=True)
class Endpoint:
    plantilla: str
    metodos: tuple[str, ...]
    alcance: str = "nutricionista"
    # cuerpo válido para POST, PATCH y PUT; puede ser una función del espacio de prueba
    cuerpo: dict | Callable | None = None
    coleccion: bool = False
    # la lista incluye filas comunes a todos los espacios; solo se prueba que lo propio no se filtre
    compartida: bool = False
    # el cuerpo es un archivo (multipart) y no JSON
    multipart: bool = False
    imagen: bool = False
    # atributo del espacio que es «lo propio» en una colección compartida
    propio: str = "condicion"
    # el recurso es común a todos los espacios (solo cambia lo propio): no tiene prueba de 404
    recurso_comun: bool = False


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
    Endpoint("pacientes/{paciente}/foto/", ("POST",), multipart=True, imagen=True),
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
    Endpoint(
        "citas/",
        ("GET", "POST"),
        cuerpo=lambda e: {
            "paciente": str(e.paciente.pk),
            "inicio": "2030-01-10T10:00:00-05:00",
            "fin": "2030-01-10T10:30:00-05:00",
        },
        coleccion=True,
    ),
    Endpoint("citas/{cita}/", ("PATCH", "DELETE"), cuerpo={"version": 1, "nota": "Cambio"}),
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
ENDPOINTS += [
    Endpoint("consultas/{consulta}/resumen/", ("GET",)),
    Endpoint(
        "consultas/{consulta}/nota/",
        ("GET", "PATCH"),
        cuerpo={"version": 1, "contenido_html": "<p>Nota</p>"},
    ),
    Endpoint("notas/", ("GET",), coleccion=True),
    Endpoint(
        "consultas/{consulta}/signos-vitales/",
        ("GET", "PATCH"),
        cuerpo={"version": 1, "presion_sistolica": 120, "presion_diastolica": 80},
    ),
    Endpoint(
        "consultas/{consulta}/historia-clinica/",
        ("GET", "PATCH"),
        cuerpo={"version": 1, "motivo": "Control", "cirugias": [{"nombre": "Cesárea"}]},
    ),
    Endpoint(
        "condiciones/",
        ("GET", "POST"),
        cuerpo={"nombre": "Lupus", "tipo": "enfermedad"},
        coleccion=True,
        compartida=True,
    ),
    Endpoint(
        "consultas/{consulta}/medicamentos/",
        ("GET", "POST"),
        cuerpo={"nombre_generico": "Metformina"},
    ),
    Endpoint(
        "consultas/{consulta}/medicamentos/{medicamento}/",
        ("PATCH", "DELETE"),
        cuerpo={"version": 1, "dosis": "850 mg"},
    ),
    Endpoint("consultas/{consulta}/suplementos/", ("GET", "POST"), cuerpo={"tipo": "Vitamina D"}),
    Endpoint(
        "consultas/{consulta}/suplementos/{suplemento}/",
        ("PATCH", "DELETE"),
        cuerpo={"version": 1, "cantidad": "1 cápsula"},
    ),
    Endpoint(
        "consultas/{consulta}/estilo-vida/",
        ("GET", "PATCH"),
        cuerpo={"version": 1, "nivel": "activo"},
    ),
    Endpoint(
        "consultas/{consulta}/mediciones/",
        ("GET", "PATCH"),
        cuerpo={"version": 1, "talla_cm": 160},
    ),
    Endpoint(
        "examenes-catalogo/",
        ("GET", "POST"),
        cuerpo={"nombre": "Examen nuevo", "categoria": "otro", "tipo_resultado": "cualitativo"},
        coleccion=True,
    ),
    Endpoint("examenes-catalogo/{examen}/", ("PATCH",), cuerpo={"version": 1, "unidad": "mg/dL"}),
    Endpoint("pacientes/{paciente}/examenes/", ("GET", "PUT"), cuerpo={"examenes": []}),
    Endpoint(
        "pacientes/{paciente}/examenes/{examen}/referencia/",
        ("PUT", "DELETE"),
        cuerpo={"referencia_min": 1, "referencia_max": 2},
    ),
    Endpoint(
        "pacientes/{paciente}/resultados/",
        ("GET", "POST"),
        cuerpo=lambda e: {"examen": str(e.examen.pk), "fecha": "2026-01-10", "valor": 90},
    ),
    Endpoint("pacientes/{paciente}/resultados/{resultado}/archivo/", ("POST",), multipart=True),
    # Alimentos y recetas (historia 4)
    Endpoint(
        "alimentos/",
        ("GET", "POST"),
        cuerpo={"nombre": "Camote", "estado": "crudo"},
        coleccion=True,
        compartida=True,
        propio="alimento",
    ),
    # Lista de grupos con conteo (sin ids): el aislamiento se prueba en test_datos_reales.py
    Endpoint("alimentos/grupos/", ("GET",), recurso_comun=True),
    Endpoint(
        "alimentos/{alimento}/", ("PATCH", "DELETE"), cuerpo={"version": 1, "grupo": "Tubérculos"}
    ),
    Endpoint(
        "alimentos/{alimento_comun}/factor-propio/",
        ("PUT", "DELETE"),
        cuerpo={"factor_correccion": 1.2},
        recurso_comun=True,
    ),
    Endpoint(
        "alimentos/{alimento_comun}/rendimiento-propio/",
        ("PUT", "DELETE"),
        cuerpo={"porcentaje_rendimiento": 85},
        recurso_comun=True,
    ),
    Endpoint("medidas-caseras/", ("GET", "POST"), cuerpo={"nombre": "Cucharada"}, coleccion=True),
    Endpoint(
        "medidas-caseras/{medida}/", ("PATCH", "DELETE"), cuerpo={"version": 1, "nombre": "Taza"}
    ),
    Endpoint("recetas/", ("GET", "POST"), cuerpo={"nombre": "Ensalada"}, coleccion=True),
    Endpoint(
        "recetas/{receta}/", ("GET", "PATCH", "DELETE"), cuerpo={"version": 1, "porciones": 2}
    ),
    # Intervención y plan de alimentación (historia 5)
    Endpoint(
        "consultas/{consulta}/diagnostico/",
        ("GET", "PATCH"),
        cuerpo={"version": 1, "problema": "Exceso de peso"},
    ),
    Endpoint("consultas/{consulta}/diagnostico/confirmar/", ("POST",)),
    Endpoint(
        "consultas/{consulta}/requerimiento/",
        ("GET", "PATCH"),
        cuerpo={"version": 1, "energia_kcal": 2000},
    ),
    Endpoint("consultas/{consulta}/planes/", ("GET", "POST"), cuerpo={}),
    Endpoint("planes/{plan}/", ("GET", "DELETE")),
    Endpoint("planes/{plan}/comidas/", ("POST",), cuerpo={"dia": 2, "tiempo_comida": "Almuerzo"}),
    Endpoint("planes/{plan}/publicar/", ("POST",)),
    Endpoint("planes/{plan_publicado}/nueva-version/", ("POST",)),
    Endpoint("planes/{plan}/impresion/", ("GET",)),
    Endpoint(
        "comidas/{comida}/", ("PATCH", "DELETE"), cuerpo={"version": 1, "tiempo_comida": "Cena"}
    ),
    Endpoint(
        "comidas/{comida}/items/",
        ("POST",),
        cuerpo=lambda e: {"tipo": "alimento", "alimento": str(e.alimento.pk), "cantidad_g": 100},
    ),
    Endpoint("items/{item}/", ("PATCH", "DELETE"), cuerpo={"version": 1, "cantidad_g": 80}),
    Endpoint(
        "configuracion/semaforo/",
        ("GET", "PATCH"),
        cuerpo={"version": 1, "limite_inferior": 75},
        recurso_comun=True,
    ),
    # Dietética (historia 7)
    Endpoint(
        "consultas/{consulta}/antecedentes-dieteticos/",
        ("GET", "PATCH"),
        cuerpo={"version": 1, "respuestas": {"preferencias": "Sin picante"}},
    ),
    Endpoint(
        "consultas/{consulta}/recordatorio/",
        ("GET", "PATCH"),
        cuerpo={"version": 1, "comentario": "Día típico"},
    ),
    Endpoint(
        "consultas/{consulta}/recordatorio/items/",
        ("GET", "POST"),
        cuerpo=lambda e: {
            "tiempo_comida": "Desayuno",
            "tipo": "alimento",
            "alimento": str(e.alimento.pk),
            "cantidad_g": 100,
        },
    ),
    Endpoint(
        "consultas/{consulta}/recordatorio/items/{item_recordatorio}/",
        ("PATCH", "DELETE"),
        cuerpo={"version": 1, "cantidad_g": 80},
    ),
    Endpoint(
        "consultas/{consulta}/frecuencia-consumo/",
        ("GET", "PATCH"),
        cuerpo={"version": 1, "respuestas": {"lacteos": "diario"}},
    ),
    # App del paciente y del tutor (historia 6): se prueban en tests/api/test_app.py
    Endpoint("app/pacientes/", ("GET",), alcance="app"),
    Endpoint("app/pacientes/{paciente}/inicio/", ("GET",), alcance="app"),
    Endpoint("app/pacientes/{paciente}/dieta/", ("GET",), alcance="app"),
    Endpoint("app/pacientes/{paciente}/preparaciones/{item}/", ("GET",), alcance="app"),
    Endpoint("app/pacientes/{paciente}/lista-compras/", ("GET",), alcance="app"),
]
# Las rutas `app/` (alcance "app") se registran con la historia 6.
