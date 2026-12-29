# Implementation Plan: SAVIA, plataforma de gestión nutricional

**Branch**: `001-gestion-nutricional` | **Date**: 2026-12-04 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/001-gestion-nutricional/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

SAVIA es un portal web para nutricionistas y una app móvil para sus pacientes (o sus tutores).
El entregable cubre las historias 1 a 8 en unas dos semanas: pacientes, consulta e historia
clínica, mediciones básicas, alimentos y recetas, diagnóstico y plan de alimentación
simplificado, app del paciente, evaluación dietética y agenda (FR-049).

Enfoque técnico: una API central en Django REST Framework concentra permisos, aislamiento por
nutricionista y todos los cálculos; el portal (React) y la app (Flutter) solo muestran lo que
la API entrega. Supabase se usa como PostgreSQL y almacenamiento de archivos, siempre a través
de la API. Cada consulta guarda sus propios registros con fecha y número; el plan publicado es
una copia fija; el guardado es automático. Los módulos de cálculo complejo existen como
pantallas sin cálculos, y los cálculos cuyas fórmulas no entregó la clienta quedan bloqueados
hasta recibirlas (constitución III).

## Technical Context

**Language/Version**: Python 3.12 (API); TypeScript 5 con Node.js 22 LTS (portal); Dart 3 con
Flutter estable 3.x (app).

**Primary Dependencies**:
- API: Django 5.2 LTS, Django REST Framework, djangorestframework-simplejwt (sesiones con
  tokens), django-simple-history (historial de cambios), drf-spectacular (documento OpenAPI),
  psycopg 3, nh3 (limpieza de texto con formato), django-cors-headers.
- Portal: React, Vite, Tailwind CSS, shadcn/ui, React Router, TanStack Query (datos y
  guardado), react-hook-form con zod (formularios), Recharts (gráficos), TipTap (notas con
  formato).
- App: Riverpod (estado), go_router (navegación), dio (llamadas a la API),
  flutter_secure_storage (tokens).

**Storage**: Supabase PostgreSQL (plan Free) para los datos; Supabase Storage con un bucket
privado para logos, fotos y PDF de exámenes. Solo la API usa las credenciales de Supabase.

**Testing**: pytest con pytest-django y factory_boy (API, incluidas las pruebas obligatorias de
aislamiento y de cálculos); Vitest con React Testing Library (portal); flutter_test (app).

**Target Platform**: API en Render (contenedor Linux); portal en Cloudflare Pages para
navegadores de escritorio actuales (Chrome, Edge, Firefox); app para Android 8+ e iOS 15+.

**Project Type**: Aplicación web + móvil con API central (tres proyectos en un repositorio).

**Performance Goals**: Las de la constitución: pantallas en 3 s o menos, búsquedas en 2 s,
API p95 de 500 ms. Con planes Free no se garantizan (ver Complexity Tracking).

**Constraints**: Plazo de unas dos semanas; planes gratuitos; texto en español (es-PE, hora de
Lima); talla en cm; datos ficticios en repositorio y pruebas; sin uso sin conexión, salvo el
respaldo local del guardado automático.

**Scale/Scope**: Prototipo para una clínica: hasta 10 nutricionistas, unos 1000 pacientes por
nutricionista, unas 35 pantallas web (10 solo de estructura) y 6 pantallas de app.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio o regla | Cómo lo cumple el diseño | Estado |
|---|---|---|
| I. Aislamiento por nutricionista | Toda tabla privada lleva `nutricionista`; las vistas filtran por el usuario autenticado; permisos solo en la API; prueba de acceso cruzado por endpoint (research R-04) | Cumple |
| II. Protección de datos | HTTPS en Render y Cloudflare; cifrado en reposo de Supabase; roles; historial de cambios; consentimiento registrado; datos ficticios; secretos en variables de entorno | Cumple con desvío en copias de seguridad (Complexity Tracking) |
| III. Cálculos centralizados | Cálculos solo en `backend/nutricion/calculos/`, con fuente y pruebas; portal y app solo muestran resultados; fórmulas sin confirmar quedan bloqueadas (P-02, P-03, P-17) | Cumple |
| IV. IA con aprobación | La IA está fuera de esta versión (historia 11) | No aplica |
| V. Historial trazable | Registros por consulta; plan publicado como copia fija; historial de cambios con autor y fecha; migraciones sin borrar datos; modelo de historial definido (FR-050) | Cumple |
| Stack aprobado | Mismo stack de la constitución; solo se agregan bibliotecas de apoyo | Cumple |
| Metas de calidad | Render Free se suspende por inactividad y Supabase Free no ofrece copias recuperables ni la disponibilidad pedida | Desvío declarado |
| Interfaz en español y estética «Huerto» | Textos en español; colores y formas de «Huerto» como tokens de Tailwind | Cumple |
| Flujo de trabajo | Commits solo del equipo; pruebas antes de integrar | Cumple |

**Resultado**: pasa con dos desvíos justificados. Re-evaluado tras la fase 1: sin cambios.

## Diseño del Inicio web (FR-058, SC-011)

El portal reemplazará el marcador de Inicio por una vista de solo lectura. Reutilizará la sesión,
los componentes visuales y la API de citas existentes. La historia 8 cubre la vista y la agenda.

1. Crear una vista de Inicio y conectarla a la ruta índice en `web/src/app/rutas.tsx`. Obtener el
   nombre de la nutricionista de la sesión y ofrecer enlaces a `/agenda` y `/pacientes`.
2. Consultar `GET citas/?desde=AAAA-MM-DD&hasta=AAAA-MM-DD` para el día actual en
   `America/Lima`. Recorrer las páginas de resultados para incluir todas las citas del día.
   Formatear las horas en Lima y ordenar por inicio. Mostrar hora y nombre del paciente.
3. Usar la consulta autenticada del portal y el filtrado de espacio del servidor. Incluir la
   identidad y la fecha en la clave de caché. Actualizar la fecha al volver a la vista y al cambiar
   el día en Lima. Mostrar carga, ausencia de citas y error con reintento.
4. Probar la vista con datos simulados para citas de hoy, fechas ajenas, varias páginas, día vacío,
   carga, error, reintento y navegación. Verificar el aislamiento en las pruebas de API con dos
   nutricionistas y filtros del día. Ejecutar las pruebas, lint y compilación del portal.

No se requieren modelos, migraciones ni endpoints nuevos. La API existente conserva la autoridad
sobre los permisos de acceso. La revisión de la constitución mantiene los principios I y II mediante
la autorización del servidor y los datos mínimos. Los demás principios conservan el diseño previo.

## Project Structure

### Documentation (this feature)

```text
specs/001-gestion-nutricional/
├── plan.md              # Este archivo
├── research.md          # Fase 0: decisiones técnicas
├── data-model.md        # Fase 1: entidades, campos y reglas
├── quickstart.md        # Fase 1: guía de arranque y validación
├── contracts/
│   ├── api.md           # Fase 1: endpoints y convenciones de la API
│   └── pantallas.md     # Fase 1: pantallas funcionales y solo de estructura
└── tasks.md             # Fase 2 (/speckit-tasks, no lo crea este comando)
```

### Source Code (repository root)

```text
backend/                     # API Django
├── config/                  # settings, urls, wsgi
├── cuentas/                 # usuarios, roles, sesiones, administrador
├── nucleo/                  # aislamiento por nutricionista, auditoría, utilidades
├── pacientes/               # pacientes, tutores, consentimiento, etiquetas, citas, notas permanentes
├── consultas/               # consultas y módulos 1 a 4 por consulta
├── nutricion/
│   ├── alimentos/           # alimentos, recetas, importación de la tabla peruana
│   ├── planes/              # plan de alimentación, publicación, lista de compras, PDF
│   └── calculos/            # funciones puras de cálculo, cada una con su fuente
├── archivos/                # Supabase Storage y URLs firmadas
└── tests/
    ├── aislamiento/
    ├── calculos/
    └── api/

web/                         # Portal React
├── src/
│   ├── app/                 # rutas, diseño general, sesión
│   ├── componentes/         # interfaz compartida (shadcn/ui, tokens «Huerto»)
│   ├── modulos/             # pacientes, agenda, consulta, base-datos, configuración
│   ├── api/                 # cliente y tipos generados desde OpenAPI
│   └── guardado/            # guardado automático y respaldo local
└── tests/

mobile/                      # App Flutter
├── lib/
│   ├── api/
│   ├── sesion/
│   └── pantallas/           # ingreso, recuperar, inicio, dieta, preparación, compras
└── test/
```

**Structure Decision**: Tres proyectos en un repositorio (`backend/`, `web/`, `mobile/`), porque
el producto tiene una API central, un portal y una app con lenguajes distintos. La API es el
único que accede a Supabase.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Metas de disponibilidad (99,9 %), tiempo de carga y API p95 no garantizadas | La constitución fija planes Free; Render Free suspende la API tras inactividad y la primera petición puede tardar cerca de un minuto | Planes pagos requieren presupuesto no aprobado. Mitigación: aviso "conectando con el servidor" en portal y app, y una consulta periódica de salud durante el horario de atención (por definir con el equipo) |
| Copias de seguridad, RPO de 15 min y RTO de 4 h no garantizados | Supabase Free no ofrece copias recuperables por el usuario ni recuperación a un punto en el tiempo, y pausa proyectos inactivos | Plan pago sin presupuesto. Mitigación obligatoria (tarea T144): copia diaria con `pg_dump` desde un flujo programado de GitHub Actions a almacenamiento privado (RPO de 24 h). Con datos ficticios el riesgo es bajo; con pacientes reales hay que resolverlo antes |
