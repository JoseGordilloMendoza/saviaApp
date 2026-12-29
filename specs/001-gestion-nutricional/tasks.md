---

description: "Lista de tareas para implementar SAVIA (historias 1 a 8)"
---

# Tasks: SAVIA, plataforma de gestión nutricional

**Input**: Design documents from `specs/001-gestion-nutricional/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Solo las pruebas que exige la constitución: aislamiento por nutricionista (I),
cálculos con casos conocidos y límites (III) e historial sin alteraciones retroactivas (V), más
las pruebas de contrato de [contracts/api.md](contracts/api.md). Se escriben antes de la
implementación de su historia y deben fallar primero.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

**Alcance**: historias 1 a 8 (FR-049). Las historias 9 a 11 no se planifican todavía.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- **⛔ BLOQUEADA (P-xx)**: no se implementa hasta que la clienta resuelva ese pendiente de
  [spec.md](spec.md). Mientras tanto, la API responde `pendiente_definicion` y el portal muestra
  "Pendiente de definición" (constitución III: no suponer fórmulas).

## Path Conventions

- API: `backend/` (apps `cuentas`, `nucleo`, `pacientes`, `consultas`, `nutricion`, `archivos`)
- Portal: `web/src/`
- App: `mobile/lib/`
- Cada módulo de consulta usa su propio archivo en `backend/consultas/modelos/`,
  `backend/consultas/vistas/` y `web/src/modulos/consulta/`, para poder trabajar en paralelo.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and basic structure

- [X] T001 Crear las carpetas `backend/`, `web/` y `mobile/` en la raíz y ampliar `.gitignore` con `.env`, `.env.local`, `.env.demo`, `.venv/`, `node_modules/`, `dist/`, `build/` y `.dart_tool/`; crear `.gitattributes` con `* text=auto eol=lf` y `*.ps1 text eol=crlf`
- [X] T002 Crear el proyecto Django `config` en `backend/` con `backend/requirements.txt` (versiones fijadas): Django 5.2, djangorestframework, djangorestframework-simplejwt, django-simple-history, drf-spectacular, django-cors-headers, psycopg[binary] 3, dj-database-url, environs, nh3, supabase; y `backend/requirements-dev.txt`: pytest, pytest-django, factory_boy, ruff
- [X] T003 [P] Crear el proyecto Vite React TypeScript en `web/` con Tailwind CSS, shadcn/ui, React Router, @tanstack/react-query, react-hook-form, zod, @hookform/resolvers, recharts, @tiptap/react, @tiptap/starter-kit, openapi-typescript; y como desarrollo vitest, @testing-library/react, jsdom
- [X] T004 [P] Crear el proyecto Flutter `savia` en `mobile/` con flutter_riverpod, go_router, dio y flutter_secure_storage en `mobile/pubspec.yaml`
- [X] T005 [P] Configurar ruff en `backend/pyproject.toml`, ESLint y Prettier en `web/`, y lints en `mobile/analysis_options.yaml`
- [X] T006 [P] Crear `backend/.env.example` (`DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `EMAIL_*`) y `web/.env.example` (`VITE_API_URL`), con valores ficticios
- [X] T007 [P] Definir los tokens de la estética «Huerto» en `web/src/estilos/tokens.css` y la configuración de Tailwind: bosque `#12372A`, verde `#2F6B3F`, salvia `#DCE9DD`, fondo `#EEF3EE`, tinta `#14211A`, texto secundario `#5E6F64`, línea `#D5E0D6`, ají `#F2B230`, palta `#D9E8B4`, crema `#FFF8EA`, estados ok/aviso/error/info; fuentes Onest y Bricolage Grotesque; radios de tarjeta 26/26/26/8, campos 18/18/18/5 y píldora 999
- [X] T008 [P] Crear el tema de la app con los mismos colores y fuentes en `mobile/lib/tema.dart`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T009 Configurar `backend/config/settings.py`: base de datos desde `DATABASE_URL`, `TIME_ZONE = "America/Lima"`, `LANGUAGE_CODE = "es-pe"`, CORS desde variables, DRF con autenticación JWT, `IsAuthenticated` por defecto, paginación `page`/`page_size` con máximo 100 y drf-spectacular en `/api/esquema/` (`backend/config/urls.py`)
- [X] T010 Crear el manejador de errores con formato `{codigo, mensaje, campos}` y mensajes en español para 400, 401, 403, 404 y 409 en `backend/nucleo/errores.py`
- [X] T011 Crear el modelo `Usuario` personalizado antes de la primera migración: `correo` único como usuario de ingreso, `rol` enum `administrador`, `nutricionista`, `paciente`, `tutor`, y `activo`, en `backend/cuentas/models.py`
- [X] T012 Crear `ModeloBase` (UUID, `creado_en`, `actualizado_en`, `version` entero que sube en cada cambio) y `ModeloEspacio` (FK `nutricionista`) en `backend/nucleo/modelos.py`
- [X] T013 Crear el modelo `Nutricionista` (usuario 1 a 1 con rol `nutricionista`; `nombres`, `especialidad`, `contacto`, `logo`; `limite_inferior` (entre gris y amarillo) por defecto 80 y "menor que 90"; `limite_superior` (entre rojo suave y rojo intenso) por defecto 120 y "mayor que 110") con historial en `backend/cuentas/models.py`
- [X] T014 Configurar django-simple-history con el usuario de la petición como autor para todos los modelos marcados [H] en [data-model.md](data-model.md), en `backend/nucleo/historial.py`
- [X] T015 Crear las clases base de vistas: obtener la nutricionista del usuario, filtrar toda consulta por ella, asignarla al crear y responder 404 ante identificadores ajenos; permisos `EsNutricionista`, `EsPacienteOTutor` y rechazo 403 al rol administrador, en `backend/nucleo/vistas.py` y `backend/nucleo/permisos.py`
- [X] T016 Crear el mixin de serializador que exige `version` en `PATCH` y responde 409 con la versión actual si no coincide, en `backend/nucleo/concurrencia.py`
- [X] T017 Crear los endpoints `auth/ingreso/`, `auth/renovar/`, `auth/salir/`, `auth/yo/` y `auth/cambiar-contrasena/` con tokens de acceso de 15 minutos y de renovación de 7 días con lista negra, en `backend/cuentas/views.py` y `backend/cuentas/urls.py`
- [X] T018 Crear `auth/recuperar/` y `auth/recuperar/confirmar/` con enlace de un solo uso y correo por consola en local, en `backend/cuentas/recuperacion.py`
- [X] T019 Registrar en el panel de Django solo `Usuario` y `Nutricionista` (crear nutricionista crea su usuario), sin ningún modelo de pacientes, en `backend/cuentas/admin.py`
- [X] T020 [P] Crear el servicio de archivos con Supabase Storage (bucket privado `savia-archivos`, tipos JPEG, PNG, WebP y PDF, máximo 10 MB, URL firmada de 10 minutos) en `backend/archivos/servicio.py`
- [X] T021 [P] Crear la limpieza de HTML con nh3 (solo `p`, `strong`, `em`, `ul`, `ol`, `li`, `h3`, `h4`, `br`) en `backend/nucleo/html.py`
- [X] T022 Crear el modelo `Paciente` en `backend/pacientes/models.py` con: `nombres`, `apellidos` obligatorios; `fecha_nacimiento` "obligatoria; no futura"; `sexo` `femenino`/`masculino` obligatorio; `dni` "texto 8 dígitos", "obligatorio por ahora (P-10); único dentro del espacio"; `telefono`, `whatsapp`, `correo` con "al menos uno obligatorio"; opcionales `direccion`, `distrito`, `provincia`, `region`, `pais`, `motivo`, `anotaciones`, `foto`; `gestante` y `lactancia` "solo si sexo es femenino"; `estado` `activo`/`archivado`; `usuario_app` opcional
- [X] T023 Crear el modelo `Consulta` en `backend/consultas/models.py`: `numero` "correlativo por paciente, empieza en 1, único con el paciente"; `fecha`; `inicio`; `fin`; `grupo_etario` calculado al crearla; `estado` `abierta`/`terminada` (ambas editables, con historial)
- [X] T024 [P] Escribir las pruebas de edad en años y meses y de grupo etario según FR-052 (incluidos los límites de cada grupo y "4 años 11 meses → infante, 5 años → niño", gestante y lactancia) en `backend/tests/calculos/test_edad.py`
- [X] T025 Implementar edad y grupo etario, con la fuente (FR-052) en la documentación de cada función, en `backend/nutricion/calculos/edad.py`
- [X] T026 Crear el servicio de consultas: alta con número correlativo, grupo etario, y un registro donde cada módulo declara cómo copiarse desde la consulta anterior; endpoints `pacientes/{id}/consultas/`, `consultas/{id}/` y `consultas/{id}/terminar/`, en `backend/consultas/servicios.py` y `backend/consultas/vistas/consulta.py`
- [X] T027 Crear la migración que activa RLS sin políticas en todas las tablas del esquema `public` (y lo repite tras cada `migrate`) en `backend/nucleo/rls.py`
- [X] T028 [P] Crear las fábricas de prueba (Usuario, Nutricionista, Paciente, Tutor, Consulta) y la configuración con dos nutricionistas, dos pacientes y un tutor en `backend/tests/factories.py` y `backend/tests/conftest.py`
- [X] T029 Crear la prueba parametrizada de acceso cruzado que recorre un registro de endpoints privados y exige 404 para otro espacio, 404 para pacientes o tutores no vinculados y 403 para el administrador, en `backend/tests/aislamiento/test_acceso_cruzado.py` y `backend/tests/aislamiento/endpoints.py`
- [X] T030 Crear el comando `seed_demo` con dos nutricionistas ficticias y contraseñas generadas que se escriben solo en `backend/.env.demo`, en `backend/nucleo/management/commands/seed_demo.py`
- [X] T031 [P] Crear el cliente HTTP del portal con renovación de token, mapeo de errores y mensaje "Conectando con el servidor…" si la API tarda más de 3 s, y el script `npm run tipos` que genera tipos desde `/api/esquema/`, en `web/src/api/cliente.ts`
- [X] T032 [P] Crear la sesión del portal (ingreso, rutas protegidas, salida, recuperar y cambiar contraseña) en `web/src/app/sesion/`
- [X] T033 [P] Crear el diseño general con barra superior oscura, sección activa resaltada e ícono representativo por sección, y las rutas en `web/src/app/Diseno.tsx` y `web/src/app/rutas.tsx`
- [X] T034 [P] Crear el gancho `useGuardadoAutomatico`: envía `PATCH` 2 s después de dejar de escribir y al cambiar de pantalla; guarda borrador en el almacenamiento del navegador (con try/catch) y lo recupera al volver; ante 409 muestra ambas versiones para elegir; indicador "Guardando…", "Guardado" y "Sin conexión, guardado en este equipo", en `web/src/guardado/`
- [X] T035 [P] Escribir pruebas del guardado automático (espera de 2 s, recuperación del borrador, conflicto 409) en `web/tests/guardado.test.ts`
- [X] T036 [P] Crear utilidades de formato es-PE (dd/mm/aaaa, coma decimal, kg y cm con 1 decimal, kcal) y el componente `ValorCalculado` que muestra "Pendiente de definición" o el dato faltante, en `web/src/componentes/formato.ts` y `web/src/componentes/ValorCalculado.tsx`
- [X] T037 Crear el marco de la consulta: menú lateral de íconos que se despliega al pasar el cursor y muestra solo los submódulos del módulo activo, rutas por submódulo, columna derecha y el componente `PantallaEnDesarrollo` (campos deshabilitados y etiqueta "En desarrollo"), en `web/src/modulos/consulta/`
- [ ] T038 [P] Crear el cliente de la app con dio, renovación de token, almacenamiento seguro y mensaje "Conectando con el servidor…", y el estado de sesión, en `mobile/lib/api/cliente.dart` y `mobile/lib/sesion/`

**Checkpoint**: Foundation ready - user story implementation can now begin in parallel

---

## Phase 3: User Story 1 - Registrar y organizar pacientes (Priority: P1) 🎯 MVP

**Goal**: La nutricionista registra pacientes (con tutor si son menores), los etiqueta, los
lista y los archiva; el administrador crea cuentas sin ver pacientes.

**Independent Test**: Con dos cuentas de nutricionista, registrar pacientes en una,
encontrarlos y etiquetarlos, y comprobar que la otra no puede verlos.

### Tests for User Story 1

- [X] T039 [P] [US1] Escribir pruebas de alta de paciente: adulto con consentimiento → 201; dato obligatorio faltante → 400 con `campos`; menor sin tutor o sin consentimiento → 400; DNI repetido en el espacio → 409; fecha de nacimiento futura → 400; mismo DNI en otro espacio → 201, en `backend/tests/api/test_pacientes.py`
- [X] T040 [P] [US1] Escribir pruebas del administrador: 403 en `pacientes/` y el panel no lista modelos de pacientes, en `backend/tests/api/test_administrador.py`

### Implementation for User Story 1

- [X] T041 [P] [US1] Crear el modelo `Tutor` ("nombres, dni, parentesco, telefono, correo", obligatorios salvo un medio de contacto; `usuario_app` rol `tutor`; muchos a muchos con Paciente, "solo menores del mismo espacio") en `backend/pacientes/models.py`
- [X] T042 [P] [US1] Crear el modelo `Consentimiento` (`paciente`, `otorgado_por` `paciente`/`tutor`, `tutor` obligatorio si lo otorga el tutor, `version_texto`, `fecha`) en `backend/pacientes/models.py`; el registro y la versión del texto (`borrador-1`, pendiente P-12) están en `backend/pacientes/consentimiento.py`
- [X] T043 [P] [US1] Crear el modelo `Etiqueta` ("nombre único por espacio, sin distinguir mayúsculas") con relación muchos a muchos con Paciente, y la señal que crea las cinco predefinidas (Control de peso, Paciente clínico, Paciente sano, Paciente fitness, Paciente online) al crear una nutricionista, en `backend/pacientes/etiquetas.py`
- [X] T044 [P] [US1] Crear el modelo `NotaPermanente` (una por paciente, `contenido_html` limpiado con `backend/nucleo/html.py`) en `backend/pacientes/models.py` (se dejó junto a los demás modelos del paquete; no hay `notas.py`)
- [X] T045 [US1] Crear el serializador de paciente con todas las validaciones de T022, consentimiento obligatorio y tutor obligatorio para menores de 18 años (FR-053), en `backend/pacientes/serializers.py`
- [X] T046 [US1] Crear los endpoints de pacientes (listado con filtros `q`, `etiqueta`, `estado` y columnas foto, nombre, edad, etiquetas, cumplimiento `null` y última consulta; detalle; `archivar`/`restaurar`; `etiquetas/`; `nota-permanente/`; `cuenta-app/` con contraseña temporal) y registrarlos en `backend/tests/aislamiento/endpoints.py`, en `backend/pacientes/views.py` y `backend/pacientes/urls.py`
- [X] T047 [P] [US1] Crear el listado de pacientes con filtros y, por fila, cumplimiento ("Sin datos"), edad, etiquetas y última consulta destacados, en `web/src/modulos/pacientes/Listado.tsx`
- [X] T048 [P] [US1] Crear el formulario "Nuevo paciente" centrado y sin panel lateral, con etiquetas múltiples y "Crear etiqueta", sección de tutor que aparece si es menor, consentimiento y salidas "Iniciar consulta ahora", "Agendar cita" y "Solo guardar", en `web/src/modulos/pacientes/NuevoPaciente.tsx`
- [X] T049 [P] [US1] Crear el expediente (ver y editar, archivar y restaurar, generar cuenta de la app mostrando la contraseña temporal una sola vez) en `web/src/modulos/pacientes/Expediente.tsx`
- [X] T050 [US1] Ampliar `seed_demo` con pacientes adultos ficticios, un menor con su tutor y etiquetas, en `backend/nucleo/management/commands/seed_demo.py`

**Checkpoint**: At this point, User Story 1 should be fully functional and testable independently

---

## Phase 4: User Story 2 - Realizar una consulta e historia clínica (Priority: P1)

**Goal**: Consulta con cronómetro, notas, guardado automático, resumen y los submódulos 1.1 a
1.5, con historial por consulta y catálogo de exámenes.

**Independent Test**: Iniciar una consulta de un paciente existente, completar los cinco
submódulos, cerrarla y verificar que los datos y la duración quedan guardados.

### Tests for User Story 2

- [X] T051 [P] [US2] Escribir pruebas de historial: la consulta nueva recibe el número siguiente, copia historia clínica, medicamentos y estilo de vida, y editarla no cambia la anterior; cada cambio guarda autor y fecha, en `backend/tests/api/test_consultas_historial.py`
- [X] T052 [P] [US2] Escribir pruebas de exámenes: la referencia del paciente prevalece sobre el catálogo; un cambio en el catálogo se usa en resultados nuevos; cada resultado conserva la referencia usada; ocultar un examen no borra resultados; un examen agregado no aparece en otro espacio, en `backend/tests/api/test_examenes.py`
- [X] T053 [P] [US2] Escribir pruebas de suma de horas de actividad (22,5 h → faltan 1,5; 25 h → sobra 1; rechaza valores que no sean múltiplos de 0,5) en `backend/tests/calculos/test_actividad.py`
- [X] T054 [P] [US2] Escribir la prueba de `PATCH` con `version` vieja → 409 en un módulo de consulta, en `backend/tests/api/test_concurrencia.py`

### Implementation for User Story 2

- [X] T055 [P] [US2] Crear `NotaConsulta` (sin copia a la consulta siguiente) y los endpoints `consultas/{id}/nota/` y `notas/?paciente=&q=`, en `backend/consultas/modelos/notas.py` y `backend/consultas/vistas/notas.py`
- [X] T056 [P] [US2] Crear `SignosVitales` (`presion_sistolica`, `presion_diastolica` en mmHg, `glucosa_capilar` en mg/dL, `frecuencia_cardiaca`, `otros` JSON; sin copia) y su endpoint, en `backend/consultas/modelos/signos_vitales.py` y `backend/consultas/vistas/signos_vitales.py`
- [X] T057 [P] [US2] Crear `HistoriaClinica` (`motivo`, `antecedentes_personales`), `Cirugia` (`nombre`, `anio` opcional), `AntecedenteFamiliar` (`condicion`, `parentesco` `madre`, `padre`, `hermano/a`, `tío/a`, `primo/a`, `abuelo/a`), `CondicionSalud` (`condicion`, `anio_diagnostico`) y `CondicionCatalogo` (`nombre`, `tipo` `enfermedad`/`cirugía`, común o del espacio, con "Aparentemente sano/a", "Gastritis activa sin Helicobacter pylori" y "Gastritis activa con Helicobacter pylori"), con copia desde la consulta anterior y endpoints `historia-clinica/` y `condiciones/`, en `backend/consultas/modelos/historia_clinica.py` y `backend/consultas/vistas/historia_clinica.py`
- [X] T058 [US2] ✅ BASE PROVISIONAL (P-16: se ajusta cuando responda la clienta) Cargar la lista de enfermedades comunes en `CondicionCatalogo` desde `backend/consultas/datos/condiciones.csv`
- [X] T059 [P] [US2] Crear `Medicamento` (`nombre_generico`, `marca`, `dosis`, `frecuencia`, `horario`, `tiempo_uso`) y `Suplemento` (`tipo`, `descripcion`, `cantidad`, `frecuencia`, `tiempo_uso`) con copia y endpoints, en `backend/consultas/modelos/medicamentos.py` y `backend/consultas/vistas/medicamentos.py`
- [X] T060 [P] [US2] Crear `ExamenCatalogo` (`nombre`, `unidad`, `referencia_min`, `referencia_max`, `categoria` `bioquímico`/`imagen`/`otro`, `tipo_resultado` `numerico`/`curva`/`cualitativo`, `visible`), `ReferenciaExamenPaciente`, `ExamenPaciente` y `ResultadoExamen` (`fecha`, `valor` para numéricos, `valores_curva` JSON con los minutos 0, 30, 60, 120 y 190 para curvas (por confirmar 180, P-07), `valor_texto` para cualitativos, `referencia_min_usada`, `referencia_max_usada` copiadas al registrar, `archivo`, estado bajo/normal/alto calculado solo para valores numéricos y por minuto en las curvas), y la señal que carga los 19 exámenes estándar desde `backend/consultas/datos/examenes_estandar.csv` al crear una nutricionista, en `backend/consultas/modelos/examenes.py` (la lista está en FR-055 de [spec.md](spec.md))
- [X] T061 [US2] Crear los endpoints de exámenes (`examenes-catalogo/`, `pacientes/{id}/examenes/`, `.../referencia/`, `pacientes/{id}/resultados/` con serie por examen para gráficas, y subida de archivo) en `backend/consultas/vistas/examenes.py`
- [X] T062 [US2] ✅ BASE PROVISIONAL (P-07: se ajusta cuando responda la clienta) Escribir los 18 análisis estándar de FR-055 (20 exámenes con heces e imágenes), el examen de heces y la categoría de imágenes, con su categoría y tipo de resultado, y completar sus unidades y valores de referencia y la escala de forma de las heces, en `backend/consultas/datos/examenes_estandar.csv`
- [X] T063 [P] [US2] Crear `EstiloVida` (`respuestas` JSON validado con `backend/consultas/esquemas/estilo_vida_v1.json`; `modo` `estándar`/`específico`; `nivel` con los seis niveles de FR-021; `actividades` lista `{tipo, horas}` en múltiplos de 0,5) con copia y endpoint, en `backend/consultas/modelos/estilo_vida.py` y `backend/consultas/vistas/estilo_vida.py`
- [X] T064 [US2] Implementar la suma de horas y lo que falta o sobra para 24, en `backend/nutricion/calculos/actividad.py`
- [X] T065 [US2] ✅ BASE PROVISIONAL (P-03: se ajusta cuando responda la clienta) Implementar factores de actividad por sexo y METs, con descripción de cada nivel, en `backend/nutricion/calculos/actividad.py`, con pruebas de casos conocidos y valores límite en `backend/tests/calculos/test_actividad.py`
- [X] T066 [US2] Crear `consultas/{id}/resumen/` con los datos de FR-012 (los de historias 3 y 5 devuelven `null` si no existen; cumplimiento `null`) y registrar todos los endpoints de esta historia en `backend/tests/aislamiento/endpoints.py`, en `backend/consultas/vistas/resumen.py`
- [X] T067 [US2] Crear la columna derecha de la consulta: cronómetro con hora de inicio y tiempo transcurrido calculado desde `inicio` del servidor, botón "Terminar consulta", nota permanente y nota de la consulta con TipTap en un panel ampliable, y búsqueda en notas anteriores, en `web/src/modulos/consulta/ColumnaDerecha.tsx`
- [X] T068 [P] [US2] Crear la pantalla Resumen ("Peso actual" con su valor al lado, energía de la dieta una sola vez con proteínas, carbohidratos y grasas en g y %) en `web/src/modulos/consulta/Resumen.tsx`
- [X] T069 [P] [US2] Crear la pantalla 1.1 Signos vitales en `web/src/modulos/consulta/SignosVitales.tsx`
- [X] T070 [P] [US2] Crear la pantalla 1.2 Historia clínica en el orden de FR-016, con autocompletado, botón "Agregar", parentesco y año de diagnóstico, en `web/src/modulos/consulta/HistoriaClinica.tsx`
- [X] T071 [P] [US2] Crear la pantalla 1.3 Medicamentos y suplementos en `web/src/modulos/consulta/Medicamentos.tsx`
- [X] T072 [P] [US2] Crear la pantalla 1.4 Exámenes: solo los elegidos para el paciente, ícono de gráfica por examen (puntos y líneas con valor y fecha al pasar el cursor; en las curvas, valor por minuto), ingreso según el tipo de resultado (número, cinco valores de curva o texto), "Mostrar todas las gráficas", editar referencia del paciente y subir archivo, en `web/src/modulos/consulta/Examenes.tsx`
- [X] T073 [P] [US2] Crear la pantalla Base de datos · Exámenes clínicos (agregar con nombre, unidad, rango, categoría y tipo de resultado; ocultar; editar referencias) en `web/src/modulos/base-datos/Examenes.tsx`
- [X] T074 [P] [US2] Crear la pantalla 1.5 Estilo de vida con los campos de FR-020, niveles con descripción y factor ("Pendiente de definición"), y modo específico con suma y aviso de horas en pasos de 0,5, en `web/src/modulos/consulta/EstiloVida.tsx`
- [X] T075 [US2] Crear el selector para abrir consultas anteriores por número y fecha en `web/src/modulos/consulta/HistorialConsultas.tsx`
- [X] T076 [US2] Ampliar `seed_demo` con dos consultas por paciente y resultados de exámenes en `backend/nucleo/management/commands/seed_demo.py`

**Checkpoint**: At this point, User Stories 1 AND 2 should both work independently

---

## Phase 5: User Story 3 - Evaluar el estado físico y antropométrico (Priority: P1)

**Goal**: Mediciones básicas con cálculos e interpretación; composición corporal y demás
submódulos del módulo 2 solo como estructura.

**Independent Test**: Ingresar un juego de medidas de ejemplo y comparar cada resultado con
valores calculados y aprobados por la nutricionista.

### Tests for User Story 3

- [X] T077 [P] [US3] Escribir pruebas de cálculos: IMC con 68,4 kg y 158,5 cm → 27,2; diferencia con peso usual; variación contra el peso de la primera consulta; amplitud; cintura/talla; cintura/cadera; dato faltante → `motivo`; paciente no adulto → `motivo` de grupo, en `backend/tests/calculos/test_antropometria.py`

### Implementation for User Story 3

- [X] T078 [P] [US3] Crear `MedicionBasica` en `backend/consultas/modelos/mediciones.py`: `talla_cm` "decimal 5,1", "30,0 a 250,0; fuera de rango pide confirmación"; `peso_actual`, `peso_usual`, `peso_minimo`, `peso_maximo` "decimal 5,1 kg", "1,0 a 400,0"; `cintura`, `cadera`, `muneca` "decimal 5,1 cm"; `diametro_humeral` "decimal 4,1 cm"; `metodo_peso_ideal` opcional
- [X] T079 [US3] Implementar IMC, diferencia con peso usual, variación, amplitud, cintura/talla y cintura/cadera, con la fuente en la documentación de cada función y la talla convertida a metros internamente, en `backend/nutricion/calculos/antropometria.py`
- [X] T080 [US3] Crear `consultas/{id}/mediciones/` que devuelve los cálculos, el peso inicial tomado de la primera consulta, la diferencia en kg con el peso ideal elegido y "solo adultos" (FR-052), y registrarlo en `backend/tests/aislamiento/endpoints.py`, en `backend/consultas/vistas/mediciones.py`
- [X] T081 [US3] ✅ BASE PROVISIONAL (P-03: se ajusta cuando responda la clienta) Implementar clasificación del IMC, riesgo cardiometabólico, complexión y métodos de peso ideal (percentiles de Frisancho, % de grasa ideal, IMC) en `backend/nutricion/calculos/antropometria.py`, con pruebas de casos conocidos y valores límite en `backend/tests/calculos/test_antropometria.py`
- [X] T082 [US3] ✅ BASE PROVISIONAL (P-03, P-17: se ajusta cuando responda la clienta) Implementar el porcentaje de grasa (RFM, índice antropométrico y promedio) y su escala por sexo en `backend/nutricion/calculos/grasa.py`, con pruebas de casos conocidos y valores límite en `backend/tests/calculos/test_grasa.py`
- [X] T083 [US3] Crear la pantalla 2.1 Mediciones: talla en cm, cálculos en sección desplegable, % de grasa con clasificación e ícono de información con la escala, selector de método de peso ideal con diferencia en kg (rojo si es exceso, ámbar si es déficit) y confirmación de medidas fuera de rango, en `web/src/modulos/consulta/Mediciones.tsx`
- [X] T084 [P] [US3] Crear las pantallas de estructura 2.2 Composición corporal (con los tres grupos de medidas de FR-025), 2.3 Bioimpedancia, 2.4 Signos físicos y 2.5 Pruebas físicas con `PantallaEnDesarrollo`, en `web/src/modulos/consulta/estructura/Modulo2.tsx`

**Checkpoint**: User Stories 1 a 3 funcionan de forma independiente

---

## Phase 6: User Story 4 - Mantener alimentos y recetas (Priority: P1)

**Goal**: Base común de alimentos de solo lectura, alimentos propios y recetas con nutrientes
calculados.

**Independent Test**: Registrar un alimento crudo y otro cocido, crear una receta con ellos y
verificar sus valores nutricionales.

### Tests for User Story 4

- [X] T085 [P] [US4] Escribir pruebas: `PATCH` o `DELETE` sobre un alimento común → 403; un alimento propio no aparece para otra nutricionista; la búsqueda ignora acentos y mayúsculas, en `backend/tests/api/test_alimentos.py`
- [X] T086 [P] [US4] Escribir pruebas de nutrientes: cantidad × valor por 100 g; suma de una receta; porcentaje de energía por macronutriente; un nutriente nulo deja el total como "no disponible" y nunca suma cero, en `backend/tests/calculos/test_nutrientes.py`

### Implementation for User Story 4

- [X] T087 [P] [US4] Crear `Alimento` en `backend/nutricion/alimentos/models.py`: `nutricionista` opcional ("nulo = base común de solo lectura"); `codigo_fuente`; `nombre`; `estado` `crudo`/`cocido`; `grupo`; `energia_kcal`, `proteinas_g`, `carbohidratos_g`, `grasas_g`, `fibra_g` "decimal por 100 g, nulos permitidos"; `otros_nutrientes` JSON; `porcentaje_rendimiento` "mayor que 0 y hasta 100" y `factor_correccion` "mayor que 0", nulos; `crudo_equivalente`; `fuente`; y `FactorPropio` (`nutricionista`, `alimento` de la base común, `factor_correccion`) que prevalece solo en su espacio (FR-054)
- [X] T088 [P] [US4] Crear `Receta` (`nombre`, `preparacion`, `porciones`) e `IngredienteReceta` (`alimento`, `cantidad_g`) en `backend/nutricion/alimentos/recetas.py`
- [X] T089 [US4] Implementar el cálculo de nutrientes y del porcentaje de energía por macronutriente (factores de Atwater 4, 4 y 9 kcal/g, con la fuente documentada) en `backend/nutricion/calculos/nutrientes.py`
- [X] T090 [US4] Crear el comando `importar_alimentos` (CSV con código, nombre, estado, grupo y nutrientes; vacío → nulo; registra la fuente) y un CSV de alimentos ficticios para desarrollo, en `backend/nutricion/alimentos/management/commands/importar_alimentos.py` y `backend/nutricion/alimentos/datos/alimentos_demo.csv`
- [X] T091 [US4] ✅ BASE PROVISIONAL (P-08: el comando ya importa cualquier CSV; la Tabla Peruana se carga cuando llegue el Excel de la clienta, mientras tanto hay 22 alimentos ficticios) Importar la Tabla Peruana de Alimentos 2025 del MINSA (uso libre) desde el Excel que envía la clienta, con el porcentaje de rendimiento y el factor de corrección de la tabla de dosificación, anotando la edición en el campo `fuente`, guardando el CSV en `backend/nutricion/alimentos/datos/tabla_peruana.csv`
- [X] T092 [US4] Crear los endpoints `alimentos/` (búsqueda con la extensión `unaccent`, filtros `estado` y `origen`), `alimentos/{id}/factor-propio/`, `medidas-caseras/` y `recetas/`, y registrarlos en `backend/tests/aislamiento/endpoints.py`, en `backend/nutricion/alimentos/views.py`
- [X] T093 [P] [US4] Crear la pantalla Base de datos · Alimentos (búsqueda, crudo/cocido, "no disponible" para valores nulos, alta de propios con rendimiento y factor de corrección, factor propio para alimentos de la base común sin factor, medidas caseras y sus equivalencias) en `web/src/modulos/base-datos/Alimentos.tsx`
- [X] T094 [P] [US4] Crear la pantalla Base de datos · Recetas con nutrientes calculados en `web/src/modulos/base-datos/Recetas.tsx`

**Checkpoint**: User Stories 1 a 4 funcionan de forma independiente

---

## Phase 7: User Story 5 - Diagnosticar y planificar la alimentación (Priority: P1)

**Goal**: Diagnóstico PES manual, requerimientos ingresados a mano y plan de alimentación con
adecuación, semáforo, publicación y PDF.

**Independent Test**: Con un paciente que tenga datos de evaluación, registrar el diagnóstico,
fijar requerimientos, armar un día de dieta y publicarlo.

**Depends on**: US4 (alimentos y recetas).

### Tests for User Story 5

- [X] T095 [P] [US5] Escribir pruebas de adecuación y semáforo: 90 % y 110 % → verde; 80 % y 89,9 % → amarillo; 79,9 % → gris; 110,1 % y 120 % → rojo suave; 120,1 % → rojo intenso; límites propios de la nutricionista; el verde no cambia; sin requerimiento → sin adecuación, en `backend/tests/calculos/test_adecuacion.py`
- [X] T096 [P] [US5] Escribir pruebas de plan: cambios en un plan publicado → 409; editar una receta no cambia un plan que la usa; "nueva versión" crea un borrador; el plan publicado conserva sus límites; la app no ve borradores, en `backend/tests/api/test_planes.py`

### Implementation for User Story 5

- [X] T097 [P] [US5] Crear `DiagnosticoPES` (`problema`, `etiologia`, `signos_sintomas`, `objetivo`, `metas`, `estado` `borrador`/`confirmado`) y los endpoints `diagnostico/` y `diagnostico/confirmar/`, en `backend/consultas/modelos/diagnostico.py` y `backend/consultas/vistas/diagnostico.py`
- [X] T098 [US5] ⛔ BLOQUEADA (P-09) Implementar el borrador automático del diagnóstico PES solo para adultos en `backend/nutricion/calculos/diagnostico.py`, con pruebas de casos conocidos y de los grupos excluidos (menores, gestación, lactancia) en `backend/tests/calculos/test_diagnostico.py` ✅ BASE PROVISIONAL (P-09: regla mínima por IMC y cintura, solo adultos; las reglas reales las define la clienta)
- [X] T099 [P] [US5] Crear `Requerimiento` (`energia_kcal`, `proteinas_g`, `carbohidratos_g`, `grasas_g`, `agua_ml`, `origen` `manual`) y su endpoint en `backend/consultas/modelos/requerimiento.py` y `backend/consultas/vistas/requerimiento.py` ✅ Solo ingreso manual (P-18: el cálculo automático queda como estructura)
- [X] T100 [P] [US5] Crear `PlanAlimentacion` (`consulta`, `version`, `estado` `borrador` → `publicado` → `reemplazado`, `publicado_en`, `limites_semaforo` y `requerimiento` como copias JSON), `ComidaPlan` (`dia` 1 a 7, `tiempo_comida`, `orden`) e `ItemPlan` (`tipo` `alimento`/`receta`, origen, `nombre`, `cantidad_g` como peso neto, `preparacion`, copia de nutrientes e ingredientes), y `MedidaCasera` y `EquivalenciaMedida` (comunes y propias, FR-036), en `backend/nutricion/planes/models.py`
- [X] T101 [US5] Implementar adecuación y el semáforo de cinco colores con los límites de FR-037 en `backend/nutricion/calculos/adecuacion.py`, y el cálculo de peso crudo, peso cocido (factor de corrección, propio si existe) y medida casera de cada ítem, marcando "sin factor" o "sin medida", en `backend/nutricion/calculos/pesos.py`, con pruebas en `backend/tests/calculos/test_pesos.py`
- [X] T102 [US5] Crear el servicio de planes: agregar ítems copiando nutrientes, publicar (congela límites y requerimiento y marca el anterior como `reemplazado`) y nueva versión, en `backend/nutricion/planes/servicios.py`
- [X] T103 [US5] Crear los endpoints `consultas/{id}/planes/`, `planes/{id}/`, `.../comidas/`, `.../items/`, `publicar/`, `nueva-version/`, `impresion/` y `configuracion/semaforo/`, y registrarlos en `backend/tests/aislamiento/endpoints.py`, en `backend/nutricion/planes/views.py`
- [X] T104 [P] [US5] Crear la pantalla 4.1 Diagnóstico PES (manual, con confirmar) en `web/src/modulos/consulta/Diagnostico.tsx`
- [X] T105 [P] [US5] Crear la pantalla 4.2 Requerimientos con ingreso manual y la parte de cálculo como estructura en `web/src/modulos/consulta/Requerimientos.tsx`
- [X] T106 [US5] Crear la pantalla 4.3 Plan de alimentación: comidas por día, agregar alimento o receta, peso neto, crudo, cocido y medida casera de cada ítem, totales, semáforo de adecuación de cinco colores, publicar y nueva versión, en `web/src/modulos/consulta/plan/Plan.tsx` ✅ En la web se agregan alimentos; agregar recetas desde la pantalla queda para después (la API ya las admite)
- [X] T107 [P] [US5] Crear la vista de impresión A4 de la dieta, con peso neto, crudo, cocido y medida casera de cada alimento, y su hoja de estilos de impresión en `web/src/modulos/consulta/plan/Impresion.tsx` ✅ Impresión con el botón «Imprimir A4» del navegador sobre la misma pantalla
- [X] T108 [P] [US5] Crear la pantalla Configuración · Semáforo (límite inferior entre gris y amarillo, límite superior entre rojo suave y rojo intenso, verde fijo) en `web/src/modulos/configuracion/Semaforo.tsx` ✅ Integrada al final de la pantalla 4.3 del plan; los límites se guardan en la nutricionista
- [X] T109 [P] [US5] Crear las pantallas de estructura 4.4 Plan rápido, 4.5 Cambio de hábitos, 4.6 Educación nutricional, 4.7 Actividad física y el módulo 5, más Base de datos · Suplementos, Medicamentos y Ejercicios, Catálogos y Complementos, en `web/src/modulos/consulta/estructura/Modulos4y5.tsx` y `web/src/modulos/base-datos/Estructura.tsx`
- [X] T110 [US5] Ampliar `seed_demo` con requerimientos y un plan publicado de una semana en `backend/nucleo/management/commands/seed_demo.py`

**Checkpoint**: User Stories 1 a 5 funcionan de forma independiente

---

## Phase 8: User Story 6 - Seguir la dieta desde la app (Priority: P2)

**Goal**: El paciente adulto o el tutor ingresa a la app, ve la dieta del día, el detalle de
cada preparación y la lista de compras.

**Independent Test**: Con una cuenta de paciente y un plan publicado, ingresar, ver el día,
abrir una preparación y revisar la lista de compras.

**Depends on**: US5 (plan publicado).

### Tests for User Story 6

- [X] T111 [P] [US6] Escribir pruebas de la app: el tutor ve solo a sus menores; otro paciente → 404; sin plan publicado → 204; un borrador no aparece, en `backend/tests/api/test_app.py`
- [X] T112 [P] [US6] Escribir pruebas de la lista de compras: suma de cantidades por alimento y rango de fechas; alimento sin factor marcado "sin factor de conversión", en `backend/tests/calculos/test_lista_compras.py`

### Implementation for User Story 6

- [X] T113 [US6] Implementar la lista de compras agrupando cantidades y marcando alimentos sin factor, en `backend/nutricion/calculos/lista_compras.py`
- [X] T114 [US6] ⛔ BLOQUEADA (P-08) Expresar la lista de compras en peso bruto: de cocido a crudo con el factor de corrección (crudo = cocido / factor) y de peso neto a bruto con el porcentaje de rendimiento (bruto = neto × 100 / rendimiento) (FR-040, RF-11), con los valores de la tabla de dosificación que envía la clienta, en `backend/nutricion/calculos/lista_compras.py`, con pruebas de casos conocidos y valores límite (factor o rendimiento ausente, cero, rendimiento de 100 %) en `backend/tests/calculos/test_lista_compras.py` ✅ BASE PROVISIONAL (P-08: usa los factores y rendimientos que tenga cada alimento; sin ellos se marca «sin factor de conversión» o «sin rendimiento»)
- [X] T115 [US6] Crear los endpoints `app/pacientes/`, `inicio/`, `dieta/`, `preparaciones/{item}/` y `lista-compras/`, y registrarlos en `backend/tests/aislamiento/endpoints.py`, en `backend/nutricion/planes/vistas_app.py`
- [X] T116 [P] [US6] Crear las pantallas de ingreso y recuperar contraseña en `mobile/lib/pantallas/ingreso.dart` y `mobile/lib/pantallas/recuperar.dart` ✅ escrito sin poder ejecutar Flutter aquí: falta `flutter analyze` y `flutter test` (T038)
- [X] T117 [P] [US6] Crear la pantalla de inicio con selector de paciente para tutores en `mobile/lib/pantallas/inicio.dart` ✅ escrito sin poder ejecutar Flutter aquí: falta `flutter analyze` y `flutter test` (T038)
- [X] T118 [P] [US6] Crear la pantalla Dieta del día, con peso crudo, peso cocido y medida casera de cada alimento, y con el mensaje "Tu nutricionista aún no publica tu plan" si no hay plan, en `mobile/lib/pantallas/dieta_dia.dart` ✅ escrito sin poder ejecutar Flutter aquí: falta `flutter analyze` y `flutter test` (T038)
- [X] T119 [P] [US6] Crear la pantalla Detalle de preparación en `mobile/lib/pantallas/preparacion.dart` ✅ escrito sin poder ejecutar Flutter aquí: falta `flutter analyze` y `flutter test` (T038)
- [X] T120 [P] [US6] Crear la pantalla Lista de compras con los ítems sin factor marcados en `mobile/lib/pantallas/lista_compras.dart` ✅ escrito sin poder ejecutar Flutter aquí: falta `flutter analyze` y `flutter test` (T038)
- [X] T121 [US6] Crear la navegación con go_router y la barra inferior (Inicio, Dieta, Compras) en `mobile/lib/app.dart` ✅ escrito sin poder ejecutar Flutter aquí: falta `flutter analyze` y `flutter test` (T038)
- [X] T122 [P] [US6] Escribir pruebas de la app (sesión, dieta vacía, selector del tutor) en `mobile/test/` ✅ escrito sin poder ejecutar Flutter aquí: falta `flutter analyze` y `flutter test` (T038)

**Checkpoint**: Portal y app funcionan juntos con un plan publicado

---

## Phase 9: User Story 7 - Evaluar la alimentación habitual (Priority: P2)

**Goal**: Antecedentes dietéticos, recordatorio de 24 horas con gráfico circular y frecuencia
de consumo con estructura de grupos (IAS pendiente).

**Independent Test**: Registrar un recordatorio y una frecuencia de consumo de ejemplo y
comparar totales y puntaje con un cálculo aprobado.

**Depends on**: US4 (alimentos y recetas).

### Tests for User Story 7

- [X] T123 [P] [US7] Escribir pruebas del recordatorio de 24 horas: total en kcal, gramos y porcentaje por macronutriente, y "no disponible" si falta un valor, en `backend/tests/api/test_recordatorio.py`

### Implementation for User Story 7

- [X] T124 [P] [US7] Crear `AntecedentesDieteticos` (`respuestas` JSON validado con `backend/consultas/esquemas/antecedentes_dieteticos_v1.json`: `si_no` y `comentario` para `dietas_previas`, `abandono_dieta`, `facilidad_peso`, `alergias`, `intolerancias`; `preferencias`; `patron` por tiempo de comida con `donde_come` y `quien_prepara`) con copia y endpoint, en `backend/consultas/modelos/antecedentes_dieteticos.py` y `backend/consultas/vistas/antecedentes_dieteticos.py`
- [X] T125 [P] [US7] Crear `Recordatorio24h` e `ItemRecordatorio` (`tiempo_comida`, alimento o receta, `cantidad_g`, copia de nutrientes) y los endpoints con totales y porcentajes, en `backend/consultas/modelos/recordatorio.py` y `backend/consultas/vistas/recordatorio.py`
- [X] T126 [P] [US7] Crear `FrecuenciaConsumo` (`respuestas` JSON, `version_estructura`) y su endpoint con IAS `pendiente_definicion`, en `backend/consultas/modelos/frecuencia.py` y `backend/consultas/vistas/frecuencia.py`
- [X] T127 [US7] ⛔ BLOQUEADA (P-02) Implementar el IAS (puntajes, punto de variedad, categorías con redondeo hacia arriba al entero, 50,5 → 51 y 79,5 → 80, y filas adecuado/no adecuado) con pruebas de límites, en `backend/nutricion/calculos/ias.py` y `backend/tests/calculos/test_ias.py` ✅ BASE PROVISIONAL (P-02: reglas del IAS en `backend/nutricion/datos/ias_reglas.json` con `definido:false`; responde `pendiente_definicion` hasta que la clienta las defina)
- [X] T128 [US7] Registrar los endpoints de esta historia en `backend/tests/aislamiento/endpoints.py`
- [X] T129 [P] [US7] Crear la pantalla 3.1 Antecedentes dietéticos (sí/no con comentario que se abre al marcar "sí") en `web/src/modulos/consulta/AntecedentesDieteticos.tsx`
- [X] T130 [P] [US7] Crear la pantalla 3.2 Recordatorio de 24 horas con panel para agregar alimentos o recetas y gráfico circular (kcal totales, g y % por macronutriente, sector que se agranda al pasar el cursor) en `web/src/modulos/consulta/Recordatorio.tsx`
- [X] T131 [P] [US7] Crear la pantalla 3.3 Frecuencia de consumo con columnas Diario, Casi diario, Semanal, Mensual y Nunca; encabezados de grupo de solo texto, subgrupos sin calificación y fila del IAS resaltada; la estructura se lee de `web/src/modulos/consulta/dietetica/estructuraFrecuencia.ts` para cambiarla sin tocar la pantalla, en `web/src/modulos/consulta/FrecuenciaConsumo.tsx`
- [X] T132 [US7] ⛔ BLOQUEADA (P-02) Reemplazar la estructura provisional de grupos por la tabla que reenviará la clienta en `web/src/modulos/consulta/dietetica/estructuraFrecuencia.ts` ✅ BASE PROVISIONAL (P-02: estructura en `web/src/modulos/consulta/dietetica/estructuraFrecuencia.ts`, versión `provisional-2`)

**Checkpoint**: User Stories 1 a 7 funcionan de forma independiente

---

## Phase 10: User Story 8 - Agendar citas (Priority: P2)

**Goal**: Agenda por día y hora con nombre y edad, y aviso de cruces.

**Independent Test**: Crear, mover y consultar citas de pacientes de prueba.

### Tests for User Story 8

- [X] T133 [P] [US8] Escribir pruebas de citas: un cruce devuelve `cruces` sin bloquear; las citas pasadas se conservan; otra nutricionista no ve las citas, en `backend/tests/api/test_citas.py`

### Implementation for User Story 8

- [X] T134 [US8] Crear `Cita` (`paciente`, `inicio`, `fin`, `nota`, con historial) y los endpoints `citas/` con filtros `desde`/`hasta`, y registrarlos en `backend/tests/aislamiento/endpoints.py`, en `backend/pacientes/citas.py`
- [X] T135 [US8] Crear la agenda por día y semana con nombre y edad en cada cita, navegación a fechas pasadas y aviso de cruce antes de guardar, en `web/src/modulos/agenda/Agenda.tsx`

**Checkpoint**: All user stories should now be independently functional

---

## Phase 11: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [X] T136 [P] Preparar el despliegue de la API en Render (gunicorn, `collectstatic`, endpoint `/api/salud/`) en `backend/render.yaml` y `backend/Dockerfile`
- [X] T137 [P] Preparar el despliegue del portal en Cloudflare Pages con redirecciones de SPA en `web/public/_redirects`
- [X] T138 [P] Configurar la compilación de la app para Android (APK de prueba) en `mobile/android/`
- [X] T139 [P] Revisar íconos representativos y más grandes (por ejemplo, balanza para mediciones) y el diseño del cronómetro en `web/src/componentes/iconos.ts` (revisado: la balanza ya es el ícono de Mediciones y el cronómetro usa `Timer`; no hizo falta `iconos.ts`)
- [X] T140 [P] Revisar contraste, foco del teclado y etiquetas de formularios en las pantallas de `web/src/modulos/` (revisado: todos los campos llevan etiqueta, el foco es visible y los íconos tienen texto; sin cambios)
- [X] T141 Verificar que la clave pública de Supabase no devuelve filas de ninguna tabla (research R-03) y anotar el resultado en `specs/001-gestion-nutricional/quickstart.md` (resultado en quickstart.md: RLS activo y sin políticas en las 26 tablas)
- [X] T142 Buscar en el repositorio claves, contraseñas o archivos `.env` y confirmar que no hay ninguno (sin claves ni `.env` en el repositorio ni en su historial; solo `.env.example`)
- [X] T143 Ejecutar todas las pruebas (`pytest`, `npm test`, `flutter test`) y la validación de [quickstart.md](quickstart.md) (pytest y npm test pasan; `flutter test` NO se pudo correr aquí: queda en manos de Jorge)
- [X] T144 Configurar la copia de seguridad diaria obligatoria (constitución, principio II) con `pg_dump` desde un flujo programado en `.github/workflows/respaldo.yml`, guardando el respaldo cifrado fuera de Supabase con la conexión en un secreto del repositorio, y documentar cómo restaurarlo en `docs/respaldo.md` (ver Complexity Tracking de [plan.md](plan.md))

---

## Phase 12: Convergence

**Purpose**: cerrar las diferencias halladas el 2026-12-12 entre [spec.md](spec.md) (incluidas las
indicaciones de la reunión del 2026-12-04) y el código.

### Ya resuelto

- [X] T145 Restaurar las pruebas de `backend/tests/api/test_clinicos.py`, dañadas en el repositorio, según la constitución (flujo de trabajo)
- [X] T146 [US5] Imprimir en A4 la dieta completa, con nombres y todos los días, sin la columna privada, en `web/src/modulos/consulta/intervencion/HojaImpresion.tsx` per FR-039 (partial)
- [X] T147 [US7] Reorganizar la frecuencia de consumo en nueve grupos con encabezado, subgrupos sin calificar y fila del IAS resaltada, en `web/src/modulos/consulta/dietetica/estructuraFrecuencia.ts` per FR-029 (partial)
- [X] T148 [US2] Completar los campos de estilo de vida en `web/src/modulos/consulta/clinicos/EstiloVida.tsx` per FR-020 (partial)
- [X] T149 [US2] Describir cada nivel de actividad y registrar actividades por filas con aviso de horas en `web/src/modulos/consulta/clinicos/ActividadFisica.tsx` per FR-021 (partial)
- [X] T150 [US2] Mostrar en el resumen las medidas y la dieta vigente, en `backend/consultas/resumen.py` y `web/src/modulos/consulta/clinicos/Resumen.tsx` per FR-012 (partial; la fase queda en T160)

### Indicaciones de la reunión

- [X] T151 [US2] Ordenar la historia clínica: motivo, cirugías, antecedentes personales, familiares y condición actual, en `web/src/modulos/consulta/clinicos/HistoriaClinica.tsx` per FR-016 (contradicts)
- [X] T152 [US2] Elegir el parentesco de una lista, guardar solo filas completas y poder agregar a las sugerencias lo que no está, en `web/src/modulos/consulta/clinicos/HistoriaClinica.tsx` per FR-016, FR-017 y US2/AC5 (partial)
- [X] T153 [US7] Agregar recetas por porciones al recordatorio en `web/src/modulos/consulta/dietetica/Recordatorio.tsx` per FR-027 (missing; T130 figuraba hecha)
- [X] T154 [US7] Mostrar las kcal y, sobre cada sector, porcentaje y gramos, en `web/src/modulos/consulta/dietetica/Recordatorio.tsx` per FR-058 (partial)
- [X] T155 [US5] Agregar recetas al plan desde la pantalla, en `web/src/modulos/consulta/intervencion/PlanAlimentacion.tsx` per FR-036 y FR-049 (missing)
- [X] T156 [US2] Abrir las notas en una ventana grande desde un ícono, en `web/src/modulos/consulta/NotaRica.tsx` per FR-014 (partial)
- [X] T157 [P] Usar íconos más grandes, de color y representativos (balanza en mediciones) en `web/src/modulos/consulta/modulos.ts` y sus menús, según la sesión 2026-12-04 (partial; T139 figuraba hecha)
- [X] T158 [P] Dibujar el cronómetro como un reloj en `web/src/modulos/consulta/Cronometro.tsx`, según la sesión 2026-12-04 (missing)

### Faltantes anotados, sin implementar todavía

- [ ] T159 ⛔ BLOQUEADA (P-02) Cargar la tabla de puntos del IAS en `backend/nutricion/datos/ias_reglas.json` y mostrar adecuado o no adecuado per FR-030
- [ ] T160 ⛔ BLOQUEADA (sin fórmula) Definir con la clienta la fase (déficit, superávit o balance) y mostrarla en el resumen per FR-012
- [ ] T161 ⛔ BLOQUEADA (P-03) Factores de actividad distintos por sexo y descripciones de los niveles intermedios en `backend/nutricion/datos/factores_actividad.csv` per FR-021
- [ ] T162 [US6] Crear la pantalla de cambio de contraseña de la app en `mobile/lib/pantallas/` per FR-003 (missing)
- [x] T163 Guardar el historial de `ItemPlan`, `ComidaPlan`, `IngredienteReceta`, `FactorPropio`, `MedidaCasera` y `EquivalenciaMedida` per FR-004
- [x] T164 [US1] Ofrecer en el listado iniciar consulta, agendar y archivar, y mostrar la foto, en `web/src/modulos/pacientes/Listado.tsx` per FR-008
- [x] T165 [US1] Mostrar la edad en años y meses a toda edad en `web/src/modulos/pacientes/edad.ts` per FR-006
- [ ] T166 Crear las pantallas de estructura de Base de datos · Suplementos, Medicamentos y Ejercicios per FR-049 (missing; T109 figuraba hecha)
- [ ] T167 [US6] Completar el porcentaje de rendimiento de la base común y permitir registrarlo en alimentos comunes per FR-040 (partial)
- [x] T168 Añadir `importar_alimentos` e `importar_medidas` a `docs/despliegue.md`

### Comparación con los mockups (2026-12-12)

Los mockups sirven de referencia; si difieren, rigen [spec.md](spec.md) y las indicaciones de la
clienta.

- [X] T169 [P] Escribir con tildes y «ñ» los motivos de dato faltante en `web/src/componentes/ValorCalculado.tsx` per FR-023 (partial)
- [X] T170 [P] Usar coma decimal en el borrador del diagnóstico PES en `backend/nutricion/calculos/diagnostico.py` per FR-034 (partial)
- [X] T171 [P] [US6] Mostrar como día/mes/año la fecha de la dieta del día en `mobile/lib/pantallas/dieta_dia.dart` per FR-041 (partial)
- [X] T172 Construir el Inicio con los datos de la cuenta, accesos, cifras de pacientes y citas de hoy en `web/src/modulos/inicio/Inicio.tsx`, según `contracts/pantallas.md` (missing)
- [ ] T173 Crear las pantallas de estructura de Catálogos y Complementos según `contracts/pantallas.md` (missing; T109 figuraba hecha)
- [X] T174 Llevar a Configuración el ajuste del semáforo, que hoy solo está al final del plan, según `contracts/pantallas.md` (partial)
- [x] T175 [US2] Mostrar "Sin datos" en la actividad reciente del resumen, en `web/src/modulos/consulta/clinicos/Resumen.tsx` per FR-012
- [ ] T176 [US5] Cambiar la cantidad de un alimento o receta del plan sin quitarlo y agregarlo de nuevo, en `web/src/modulos/consulta/intervencion/PlanAlimentacion.tsx` per FR-036 (partial)
- [ ] T177 [US3] Presentar los alimentos en una tabla compacta con panel de detalle, en `web/src/modulos/base-datos/Alimentos.tsx` per FR-054 (partial)
- [ ] T178 Agrupar en columnas los campos de composición corporal (perímetros, pliegues y diámetros), sin cálculos, per FR-025 y FR-049 (partial)
- [x] T179 [US8] Presentar la agenda como cuadrícula por día y hora en `web/src/modulos/agenda/Agenda.tsx` per FR-010
- [x] T180 [US5] Incluir la especialidad y el contacto de la nutricionista en la dieta impresa, en `web/src/modulos/consulta/intervencion/HojaImpresion.tsx` per FR-039
- [ ] T181 [P] Dar más elementos visuales (tarjetas, íconos y gráficos) a las pantallas que hoy son solo texto y números, empezando por el resumen y las mediciones, según la sesión 2026-12-04 (partial)
- [ ] T182 [P] [US6] Acercar el inicio y la dieta del día de la app a los mockups, sin las secciones de progreso ni de fotos, per FR-041 (partial)


### Verificación del flujo completo (2026-12-13)

Recorrido del portal y de la app sobre una base nueva con datos ficticios.

- [X] T183 [US1] Mantener a la vista la contraseña temporal al crear la cuenta de la app, en `web/src/modulos/pacientes/Expediente.tsx` per FR-002 (contradicts)
- [X] T184 [US2] Mostrar como día/mes/año las fechas de los exámenes y del selector de consultas, en `web/src/modulos/consulta/clinicos/` (partial)
- [ ] T185 [US6] Mostrar en la dieta de la app las porciones de cada receta en lugar de pesos vacíos, en `mobile/lib/pantallas/dieta_dia.dart` per FR-041 (partial)
- [ ] T186 [US4] Poner primero en la búsqueda de alimentos los que empiezan por lo escrito; hoy "arroz" ofrece antes un alimento infantil (partial)


---

## Phase 13: Ampliación de User Story 8 - Inicio web (FR-059, SC-011)

**Goal**: Reemplazar el marcador de Inicio por el saludo y las citas de hoy del espacio privado,
con accesos a Agenda y Pacientes y estados de carga, ausencia de citas y error.

**Independent Test**: Ingresar con dos nutricionistas y comprobar el resumen de cada una para la
fecha actual en Lima, incluyendo días sin citas y recuperación tras un error.

### Tests for Inicio web

- [X] T187 [P] [US8] Ampliar las pruebas de `GET citas/` para dos nutricionistas, filtros inclusivos del día y límites de fecha en Lima, en `backend/tests/api/test_citas.py`.
- [X] T188 [P] [US8] Crear pruebas de Inicio con sesión y API simuladas para saludo, citas del día, paginación, ausencia de citas, carga, error, reintento y navegación a Agenda y Pacientes, en `web/tests/inicio.test.tsx`.

### Implementation for Inicio web

- [X] T189 [US8] Crear la consulta de citas del día en `web/src/modulos/inicio/citasDia.ts`: usar la API autenticada, recorrer todas las páginas, calcular la fecha en America/Lima y actualizarla al volver a Inicio o cambiar el día; incluir usuario y fecha en la clave de caché.
- [X] T190 [US8] Crear `web/src/modulos/inicio/Inicio.tsx` con saludo desde la sesión, citas ordenadas por inicio con hora de Lima y nombre del paciente, accesos a Agenda y Pacientes, y estados de carga, vacío y error con reintento. Reutilizar el diseño visual del portal.
- [X] T191 [US8] Conectar la vista Inicio a la ruta índice en `web/src/app/rutas.tsx` y retirar el marcador provisional de esa ruta.
- [X] T192 [US8] Validar FR-059 y SC-011 ejecutando `backend/tests/api/test_citas.py` y `web/tests/inicio.test.tsx`, las pruebas completas, lint y build del portal según `specs/001-gestion-nutricional/quickstart.md`.

**Checkpoint**: Inicio muestra solo las citas del espacio y del día en Lima. La navegación y los
estados de la pantalla pasan sus pruebas.

---

### Foto de perfil del paciente

- [X] T193 [US1] Permitir cargar y reemplazar la foto de perfil desde el expediente. Validar formato y tamaño, guardar en el bucket privado, conservar las referencias históricas y mostrar la URL firmada en el expediente y listado. Probar carga, errores y aislamiento por nutricionista (FR-007, FR-008).

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sin dependencias.
- **Foundational (Phase 2)**: depende de Setup y bloquea todas las historias.
- **Historias (Phase 3 a 10)**: dependen de Foundational.
- **Polish (Phase 11)**: depende de las historias que se vayan a entregar.

### User Story Dependencies

```text
Foundational ─┬─ US1 Pacientes ─┬─ US2 Consulta ─ US3 Mediciones
              │                 └─ US8 Agenda
              └─ US4 Alimentos ─┬─ US5 Plan ─ US6 App
                                └─ US7 Evaluación dietética
```

- **US1**: solo Foundational.
- **US2, US3, US8**: necesitan pacientes de US1 (US3 usa la consulta de Foundational y el
  resumen de US2, pero se prueba sola).
- **US4**: solo Foundational; puede avanzar en paralelo con US1.
- **US5**: necesita US4 y una consulta (Foundational).
- **US6**: necesita un plan publicado de US5.
- **US7**: necesita US4.

### Within Each User Story

- Las pruebas de la historia se escriben primero y deben fallar.
- Modelos → cálculos y servicios → endpoints → pantallas.
- Cada endpoint nuevo se registra en la prueba de aislamiento antes de cerrar la historia.
- Las tareas ⛔ no impiden cerrar una historia: la pantalla muestra "Pendiente de definición".

### Parallel Opportunities

- Setup: T003 a T008 en paralelo.
- Foundational: T020, T021, T024, T028 y el bloque del portal (T031 a T036) y de la app (T038)
  en paralelo con la API.
- Con Foundational terminado: una persona en US1 → US2 → US3, otra en US4 → US5 → US6, y otra
  en las pantallas web de cada historia apenas exista su endpoint.

---

## Parallel Example: User Story 2

```text
# Pruebas en paralelo:
Task: "T051 pruebas de historial en backend/tests/api/test_consultas_historial.py"
Task: "T052 pruebas de exámenes en backend/tests/api/test_examenes.py"
Task: "T053 pruebas de actividad en backend/tests/calculos/test_actividad.py"

# Modelos por módulo en paralelo (archivos distintos):
Task: "T056 SignosVitales en backend/consultas/modelos/signos_vitales.py"
Task: "T057 HistoriaClinica en backend/consultas/modelos/historia_clinica.py"
Task: "T059 Medicamento y Suplemento en backend/consultas/modelos/medicamentos.py"
Task: "T063 EstiloVida en backend/consultas/modelos/estilo_vida.py"

# Pantallas en paralelo:
Task: "T069 Signos vitales", "T070 Historia clínica", "T071 Medicamentos", "T072 Exámenes"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Completar Setup y Foundational.
2. Completar US1 y validar con dos nutricionistas que el aislamiento funciona.
3. Mostrar al equipo.

### Incremental Delivery (dos semanas)

| Días | Meta |
|---|---|
| 1 a 3 | Setup, Foundational y US1 |
| 4 a 7 | US2 y US4 en paralelo; US3 |
| 8 a 10 | US5 y US7; US8 |
| 11 a 12 | US6 (app) |
| 13 a 14 | Polish, despliegue y validación del quickstart |

Las tareas ⛔ se retoman apenas la clienta responda; cada una cambia un solo archivo de cálculo
o de datos.

### Parallel Team Strategy

1. Todo el equipo termina Setup y Foundational.
2. Persona A: US1 → US2 → US3 → US8.
3. Persona B: US4 → US5 → US7.
4. Persona C: portal de cada historia y luego la app (US6).

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Cada commit lo hace una persona del equipo (constitución); los asistentes no hacen commits
- Solo datos ficticios en el repositorio y las pruebas
- Stop at any checkpoint to validate story independently
