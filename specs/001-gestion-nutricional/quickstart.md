# Quickstart: SAVIA

**Fecha**: 2026-12-04 | **Plan**: [plan.md](plan.md)

Guía para levantar el proyecto en local y comprobar que cada historia funciona. Los comandos
exactos de instalación los fija `tasks.md`; aquí van requisitos, variables y pruebas de
validación.

## Requisitos previos

- Python 3.12, Node.js 22 LTS y Flutter estable 3.x (con Android Studio o un emulador).
- Un proyecto de Supabase (plan Free) con un bucket privado `savia-archivos`.
- Git, y en Windows PowerShell 5.1 o superior.

## Variables de entorno

Se guardan en `backend/.env`, `web/.env.local` y en la configuración de la app; ninguno de esos
archivos se sube al repositorio (constitución II). Cada proyecto tendrá un `.env.example`.

| Variable | Proyecto | Para qué |
|---|---|---|
| `DATABASE_URL` | backend | Conexión a PostgreSQL de Supabase |
| `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` | backend | Storage (nunca en web ni app) |
| `DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS` | backend | Seguridad |
| `EMAIL_*` | backend | Recuperación de contraseña (consola en local) |
| `VITE_API_URL` | web | URL de la API |
| `API_URL` | mobile | URL de la API (`--dart-define`) |

## Arranque local

1. **API**: crear el entorno virtual, instalar dependencias, aplicar migraciones, cargar
   datos ficticios (`seed_demo`) y la base de alimentos de desarrollo, crear el administrador y
   levantar el servidor en `http://localhost:8000`. El esquema queda en `/api/esquema/`.
2. **Portal**: instalar dependencias y levantar Vite en `http://localhost:5173`.
3. **App**: ejecutar en el emulador apuntando a la API (en Android, `http://10.0.2.2:8000`).
4. **Pruebas**: `pytest` en `backend/`, `npm test` en `web/` y `flutter test` en `mobile/`.

Datos de demostración (`seed_demo`): dos nutricionistas, pacientes ficticios adultos y uno menor
con tutor, consultas, exámenes y un plan publicado. Las contraseñas se generan al cargar y se
escriben solo en `backend/.env.demo`, que no se sube.

## Validación por historia

| # | Escenario | Resultado esperado |
|---|---|---|
| 1 | Ingresar como nutricionista A, crear paciente adulto con consentimiento y dos etiquetas | Aparece en el listado con edad y etiquetas |
| 1 | Crear un menor sin tutor | No se guarda e indica qué falta |
| 1 | Con la nutricionista B, abrir la URL de un paciente de A | 404 |
| 1 | Administrador en `/admin/` | Ve usuarios y nutricionistas, no pacientes |
| 2 | Iniciar consulta, llenar signos vitales, cortar la red y recargar | Lo escrito sigue ahí; el indicador pasa a "Guardado" al volver la red |
| 2 | Crear la consulta n.º 2 | Historia clínica copiada; la n.º 1 no cambia |
| 2 | Agregar ferritina al catálogo y cambiar la referencia de glucosa solo para un paciente | El resultado nuevo usa la referencia del paciente; los anteriores conservan la suya |
| 2 | Abrir la gráfica de un examen | Solo esa gráfica; "Mostrar todas" despliega el resto |
| 2 | Actividad específica con 22,5 horas | Aviso: faltan 1,5 horas |
| 3 | Talla 158,5 cm y peso 68,4 kg | IMC 27,2; clasificación "Pendiente de definición" hasta P-03 |
| 4 | Editar o borrar un alimento de la base común | Rechazado |
| 5 | Plan con requerimiento manual; publicar; editar la receta usada | El plan publicado no cambia |
| 5 | Imprimir la dieta | Vista A4 lista para guardar como PDF |
| 6 | Ingresar a la app como tutor | Ve solo a su menor y su plan publicado |
| 6 | Lista de compras con un alimento sin factor | Aparece marcado "sin factor de conversión" |
| 7 | Recordatorio con tres alimentos | Total en kcal y gráfico circular con g y % |
| 8 | Cita que se cruza con otra | Advertencia antes de guardar |

## Verificaciones de seguridad

- Con la clave pública de Supabase, consultar cualquier tabla por su API de datos: no devuelve
  filas (research R-03).
- Buscar en el repositorio claves o archivos `.env`: no debe haber ninguno.
- Ejecutar `pytest tests/aislamiento`: todas las pruebas pasan.

### Resultado de la verificación de la clave pública de Supabase (T141, 2026-12-11)

En el proyecto `savia`, el asesor de seguridad de Supabase muestra que **las 26 tablas del esquema
`public` tienen RLS activado y ninguna política**. Con RLS activo y sin políticas, la clave pública
(`anon`/publishable) no puede leer ni escribir ninguna fila: solo el backend, con la conexión directa
(rol propietario), accede a los datos. Resultado: cumple research R-03.

Pendiente al aplicar las migraciones nuevas en Supabase: volver a revisar el asesor, porque cada tabla
nueva debe nacer con RLS activo (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`) o la clave pública
podría leerla. Hoy la base solo tiene las tablas de las primeras migraciones.

### Validar Inicio web (FR-059, SC-011)

Con la API y el portal en marcha, ingresar como nutricionista y abrir Inicio. Crear citas para hoy
y para otro día desde Agenda. Inicio debe mostrar el saludo y solo las citas de hoy en Lima,
ordenadas por hora. Repetir con otra nutricionista y comprobar que los datos se mantienen separados.

Comprobar un día sin citas, la navegación a Agenda y Pacientes, y la recuperación al restablecer la
conexión después de un error. Las pruebas automatizadas del portal deben cubrir también carga y
paginación. Ejecutar las comprobaciones del portal desde la raíz del repositorio.

```powershell
npm.cmd --prefix web test
npm.cmd --prefix web run lint
npm.cmd --prefix web run build
```

Para verificar el aislamiento de la API, ejecutar desde `backend` las pruebas de citas.

```powershell
.\.venv\Scripts\python.exe -m pytest tests/api/test_citas.py -q
```

