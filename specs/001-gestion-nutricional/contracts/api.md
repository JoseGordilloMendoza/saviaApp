# Contrato de la API: SAVIA

**Fecha**: 2026-12-04 | **Modelo de datos**: [data-model.md](../data-model.md)

Este contrato fija recursos, permisos y convenciones. El detalle de campos sale de
[data-model.md](../data-model.md); al implementar, la API publica su documento OpenAPI en
`/api/esquema/`, y los tipos del portal se generan desde allí.

## Convenciones

- Base: `/api/v1/`. JSON en UTF-8. Decimales con punto. Fechas en ISO 8601 con zona
  America/Lima.
- Autenticación: `Authorization: Bearer <token de acceso>`. Tokens de acceso de 15 minutos y de
  renovación de 7 días.
- Listados paginados: `?page=` y `?page_size=` (máximo 100); respuesta `{count, next, previous,
  results}`.
- Cambios parciales con `PATCH`, que debe incluir el campo `version` leído. Si otro cambio llegó
  antes, la respuesta es `409` con la versión actual.
- Valores calculados: `{"valor": 23.4, "unidad": "kg/m2"}` o `{"valor": null,
  "motivo": "falta talla"}`. Si la fórmula está pendiente de la clienta:
  `{"valor": null, "motivo": "pendiente_definicion"}`.
- Errores: `{"codigo": "...", "mensaje": "texto en español", "campos": {...}}`.

| Código | Cuándo |
|---|---|
| 400 | Datos inválidos (`campos` indica cuáles) |
| 401 | Sin sesión o token vencido |
| 403 | Rol sin permiso para ese tipo de recurso (por ejemplo, administrador en pacientes) |
| 404 | El recurso no existe **o pertenece a otro espacio** (no se revela cuál de las dos) |
| 409 | Edición simultánea o regla de negocio (plan publicado, DNI duplicado) |

## Roles y alcance

| Prefijo | Roles | Alcance |
|---|---|---|
| `/api/v1/auth/` | Todos | Ingreso, renovación, salida, recuperación y cambio de contraseña |
| `/api/v1/` (resto) | `nutricionista` | Solo su espacio |
| `/api/v1/app/` | `paciente`, `tutor` | Solo pacientes vinculados y planes publicados |
| `/admin/` | `administrador` | Panel de Django: usuarios y nutricionistas |

## Endpoints

### Sesión

| Método y ruta | Uso | Historia |
|---|---|---|
| `POST auth/ingreso/` | Correo y contraseña → tokens y rol | 1, 6 |
| `POST auth/renovar/` | Renueva el token de acceso | 1, 6 |
| `POST auth/salir/` | Invalida el token de renovación | 1, 6 |
| `POST auth/recuperar/` y `POST auth/recuperar/confirmar/` | Envía enlace y fija nueva contraseña | 6 |
| `POST auth/cambiar-contrasena/` | Cambio con contraseña actual | 1 |
| `GET auth/yo/` | Datos del usuario y su perfil | 1, 6 |

### Pacientes y agenda (historia 1 y 8)

| Método y ruta | Uso |
|---|---|
| `GET, POST pacientes/` | Listado con filtros `q`, `etiqueta`, `estado`; alta con consentimiento y tutor si es menor |
| `GET, PATCH pacientes/{id}/` | Expediente |
| `POST pacientes/{id}/archivar/` y `/restaurar/` | Archivar o recuperar |
| `POST pacientes/{id}/cuenta-app/` | Crea o reinicia la cuenta de la app (paciente adulto o tutor) con contraseña temporal |
| `GET, POST etiquetas/` y `PATCH, DELETE etiquetas/{id}/` | Etiquetas del espacio |
| `GET, PUT pacientes/{id}/nota-permanente/` | Nota permanente |
| `GET, POST citas/` (`?desde=&hasta=`) y `PATCH, DELETE citas/{id}/` | Agenda e Inicio web; la respuesta de alta incluye `cruces` si los hay |

El listado devuelve por fila: foto, nombre, edad, etiquetas, cumplimiento (`null` = sin datos)
y fecha de la última consulta.

Para Inicio web, `GET citas/?desde=AAAA-MM-DD&hasta=AAAA-MM-DD` devuelve las citas del espacio
autenticado cuyo inicio cae en la fecha indicada en Lima. Los límites son inclusivos por día.
El portal recorre `next` hasta terminar y usa `inicio` y `paciente_nombre` para el resumen.

### Consulta (historias 2, 3 y 7)

| Método y ruta | Uso |
|---|---|
| `GET, POST pacientes/{id}/consultas/` | Historial; crear copia los datos de la consulta anterior |
| `GET consultas/{id}/` | Cabecera: número, fecha, inicio, grupo etario, estado |
| `POST consultas/{id}/terminar/` | Fija la hora de fin |
| `GET consultas/{id}/resumen/` | Datos de FR-012 ya calculados |
| `GET, PATCH consultas/{id}/nota/` | Nota de la consulta |
| `GET notas/?paciente=&q=` | Búsqueda en notas de consultas anteriores |
| `GET, PATCH consultas/{id}/signos-vitales/` | Módulo 1.1 |
| `GET, PATCH consultas/{id}/historia-clinica/` | Módulo 1.2 con listas de cirugías, antecedentes y condiciones |
| `GET condiciones/?q=&tipo=` y `POST condiciones/` | Autocompletado y "Agregar" |
| `GET, POST consultas/{id}/medicamentos/` y `/suplementos/`, `PATCH, DELETE` por ítem | Módulo 1.3 |
| `GET, PATCH consultas/{id}/estilo-vida/` | Módulo 1.5; respuesta incluye suma de horas y factor (`pendiente_definicion` hasta P-03) |
| `GET, PATCH consultas/{id}/mediciones/` | Módulo 2.1; respuesta incluye los cálculos de FR-023 |
| `GET, PATCH consultas/{id}/antecedentes-dieteticos/` | Módulo 3.1 |
| `GET, PATCH consultas/{id}/recordatorio/` y `POST, PATCH, DELETE consultas/{id}/recordatorio/items/` | Módulo 3.2; respuesta incluye totales y porcentajes |
| `GET, PATCH consultas/{id}/frecuencia-consumo/` | Módulo 3.3; respuesta incluye IAS (`pendiente_definicion` hasta P-02) |
| `GET, PATCH consultas/{id}/diagnostico/` y `POST .../confirmar/` | Módulo 4.1 |
| `GET, PATCH consultas/{id}/requerimiento/` | Requerimientos ingresados a mano |

### Exámenes (historia 2)

| Método y ruta | Uso |
|---|---|
| `GET, POST examenes-catalogo/` y `PATCH examenes-catalogo/{id}/` | Catálogo del espacio; `visible=false` oculta |
| `GET, PUT pacientes/{id}/examenes/` | Exámenes elegidos para el paciente |
| `PUT, DELETE pacientes/{id}/examenes/{examen}/referencia/` | Referencia propia del paciente |
| `GET, POST pacientes/{id}/resultados/` (`?examen=`) | Resultados con estado bajo, normal o alto; serie para gráficas |
| `POST pacientes/{id}/resultados/{r}/archivo/` | Sube PDF o foto del examen |

### Alimentos y recetas (historia 4)

| Método y ruta | Uso |
|---|---|
| `GET alimentos/?q=&estado=&origen=&grupo=&page=` | Base común y propios; búsqueda sin acentos; cada alimento trae `carbohidratos_aproximados`, `otros_nutrientes` y sus `medidas` (medida y gramos) |
| `GET alimentos/grupos/` | Grupos con alimentos visibles y cuántos tiene cada uno (`[{grupo, total}]`) |
| `POST alimentos/`, `PATCH, DELETE alimentos/{id}/` | Solo propios; sobre la base común responde 403 |
| `PUT, DELETE alimentos/{id}/factor-propio/` | Factor de corrección propio para un alimento de la base común (FR-054) |
| `GET, POST medidas-caseras/` y `PATCH, DELETE medidas-caseras/{id}/` | Medidas caseras comunes y propias, con sus equivalencias en gramos por alimento (FR-036) |
| `GET, POST recetas/` y `GET, PATCH, DELETE recetas/{id}/` | Recetas con nutrientes calculados |

### Plan de alimentación (historia 5)

| Método y ruta | Uso |
|---|---|
| `GET, POST consultas/{id}/planes/` | Planes de la consulta |
| `GET planes/{id}/` | Plan con totales, adecuación (si hay requerimiento) y, por ítem, peso neto, crudo, cocido y medida casera |
| `POST, PATCH, DELETE planes/{id}/comidas/` e `.../items/` | Solo en borrador; en publicado responde 409 |
| `POST planes/{id}/publicar/` | Congela plan, requerimiento y límites |
| `POST planes/{id}/nueva-version/` | Copia un plan publicado como borrador |
| `GET planes/{id}/impresion/` | Datos para la vista de impresión A4 |
| `GET, PATCH configuracion/semaforo/` | Límite inferior (gris/amarillo) y superior (rojo suave/rojo intenso) |

### App del paciente o tutor (historia 6)

| Método y ruta | Uso |
|---|---|
| `GET app/pacientes/` | Pacientes vinculados (uno para un adulto, uno o más para un tutor) |
| `GET app/pacientes/{id}/inicio/` | Nutricionista, próxima cita y resumen del día |
| `GET app/pacientes/{id}/dieta/?fecha=` | Comidas del día del plan publicado; `204` si no hay plan |
| `GET app/pacientes/{id}/preparaciones/{item}/` | Detalle de preparación |
| `GET app/pacientes/{id}/lista-compras/?desde=&hasta=` | Cantidades en peso bruto; marca ítems sin factor |

### Archivos

Las respuestas con archivos incluyen `url` firmada válida por 10 minutos. Tipos permitidos:
JPEG, PNG, WebP y PDF; máximo 10 MB.

## Pruebas de contrato obligatorias

1. Cada endpoint privado con usuario de otro espacio → 404 (constitución I).
2. Endpoints `app/` con otro paciente o tutor no vinculado → 404.
3. Administrador en cualquier endpoint de pacientes → 403.
4. `PATCH` con `version` vieja → 409.
5. Cambios en plan publicado → 409; la app no ve borradores.
6. Alimento de la base común: `PATCH` o `DELETE` → 403.
