<!--
Sync Impact Report (temporal: revisar y eliminar antes de confirmar el archivo)

- Cambio de versión: plantilla sin completar → 1.0.0 (primera versión)
- Principios modificados: ninguno (todos son nuevos)
  - I. Aislamiento por nutricionista
  - II. Protección de datos personales y de salud
  - III. Cálculos nutricionales correctos y centralizados
  - IV. IA asistida con aprobación profesional
  - V. Historial trazable y sin alteraciones retroactivas
- Secciones añadidas: Restricciones técnicas y de calidad; Flujo de trabajo y control de calidad;
  Governance
- Secciones eliminadas: ninguna
- Fuente: CONTEXTO_SAVIA.md (actualizado el 2026-11-25, con notas del 2026-11-26)
- Propuestas que no figuran en la fuente y el equipo debe aprobar:
  - Pruebas automáticas obligatorias (principios I, III, IV y V)
  - Prohibición de datos reales de pacientes y de secretos en el repositorio
  - Flujo de Spec Kit, revisión de cambios y reglas de gobierno
- Pendientes:
  - TODO(RATIFICATION_DATE): fecha en que el equipo apruebe esta constitución
  - Verificar que los planes Free permitan cumplir las copias, el RPO, el RTO y la disponibilidad
  - Definir con la clienta cómo se guarda el historial de consultas
-->

# SAVIA Constitution

SAVIA es una plataforma de gestión nutricional compuesta por un portal web para nutricionistas y
una app móvil para sus pacientes. Las palabras MUST (obligatorio), MUST NOT (prohibido) y SHOULD
(recomendado; apartarse exige justificarlo) tienen carácter normativo.

## Core Principles

### I. Aislamiento por nutricionista (NO NEGOCIABLE)

- Cada nutricionista MUST ser dueña de su espacio y de sus datos (*tenant*: espacio privado).
- Un usuario MUST NOT ver ni modificar datos ajenos (RN-01, RN-02).
- Cada paciente MUST acceder solo a su propia información, mediante una cuenta vinculada a su
  nutricionista.
- Los permisos MUST verificarse en el servidor; ocultar opciones en la interfaz no basta.
- Cada operación que lea o escriba datos privados MUST tener una prueba automática que demuestre
  que se rechaza el acceso desde otro espacio y desde otro paciente.

**Razón**: una sola fuga entre espacios expone datos de salud y rompe la confianza en el producto.

### II. Protección de datos personales y de salud

- El tratamiento de datos MUST cumplir la Ley 29733 y su reglamento (DS 016-2024-JUS).
- El sistema MUST usar HTTPS, cifrado, control de acceso por roles, auditoría y copias de
  seguridad.
- El repositorio, las pruebas y los mockups MUST usar solo datos ficticios.
- Las claves, contraseñas y tokens MUST NOT guardarse en el repositorio.
- Toda especificación que incorpore un dato personal nuevo MUST indicar para qué se usa y quién
  puede verlo.

**Razón**: la información clínica es sensible y su protección es una obligación legal.

### III. Cálculos nutricionales correctos y centralizados

- Los cálculos nutricionales MUST implementarse en la API central (Django); web y app MUST usar
  esos resultados y MUST NOT duplicar las fórmulas.
- Los registros nutricionales de alimento crudo y cocido MUST ser distintos (RN-04).
- La lista de compras MUST convertir cocido a crudo con el factor de rendimiento (cambio de peso
  por la cocción) y descontar partes no comestibles con el factor de corrección (RF-11).
- La adecuación de una dieta (porcentaje del requerimiento que cubre) MUST evaluarse en energía y
  en cada macronutriente con rango objetivo de 90 % a 110 % y semáforo verde, amarillo y rojo
  (RF-10.5).
- Cada fórmula MUST documentar su fuente y tener pruebas automáticas con ejemplos de resultado
  conocido, incluidos los valores límite.
- Una fórmula, rango o puntaje ambiguo MUST aclararse antes de implementarlo; MUST NOT completarse
  por suposición.

**Razón**: un cálculo erróneo afecta directamente las decisiones sobre la salud del paciente.

### IV. IA asistida con aprobación profesional (NO NEGOCIABLE)

- La IA MUST usar solo la base de datos del sistema y MUST NOT inventar alimentos, cantidades ni
  valores nutricionales.
- La IA MUST NOT emitir diagnósticos.
- El contenido generado por IA MUST NOT publicarse ni mostrarse al paciente sin la aprobación
  de la nutricionista (RN-09, RF-10.9, RF-13).
- Las pruebas automáticas MUST comprobar que se rechazan los alimentos inexistentes y las
  publicaciones sin aprobación.

**Razón**: la responsabilidad clínica es de la profesional, no de la herramienta.

### V. Historial trazable y sin alteraciones retroactivas

- Cambiar una receta MUST NOT alterar las dietas ya asignadas (RN-11).
- Los cambios clínicos y nutricionales MUST quedar registrados (RN-10), con autor y fecha.
- Una migración (cambio de estructura de la base de datos) MUST NOT perder ni reescribir el
  historial existente.
- El modelo del historial de consultas (sobrescribir o conservar por fecha y número) MUST
  definirse antes de planificar el almacenamiento de datos de consulta.
- Las pruebas automáticas MUST comprobar que las dietas asignadas se conservan tras editar sus
  recetas.

**Razón**: la evolución del paciente solo es fiable si lo registrado antes permanece íntegro.

## Restricciones técnicas y de calidad

### Stack aprobado (confirmado el 2026-11-25)

| Capa | Tecnología |
|---|---|
| Frontend web | React, TypeScript, Vite, Tailwind CSS y shadcn/ui |
| Backend | Django y Django REST Framework |
| Base de datos y almacenamiento | Supabase (PostgreSQL), plan Free |
| App móvil | Flutter y Dart (Android e iOS) |
| Despliegue | Cloudflare Pages (web) y Render (API) |

Sustituir o añadir una tecnología principal MUST aprobarse mediante una enmienda.

### Metas de calidad

Son metas iniciales, pendientes de validar con el presupuesto. Los planes técnicos SHOULD
cumplirlas y MUST declarar las que no puedan cumplir y el motivo. En particular, la API en Render
plan Free puede suspenderse por inactividad.

| Medida | Meta |
|---|---|
| Carga de pantallas | 3 s o menos |
| Búsquedas | 2 s o menos |
| Respuesta de la API (p95: 95 % de las respuestas) | 500 ms o menos |
| Disponibilidad mensual | 99,9 % |
| Pérdida máxima de datos (RPO) | 15 minutos |
| Tiempo máximo de recuperación (RTO) | 4 horas |

### Interfaz

- El texto visible para los usuarios MUST estar en español.
- El portal web y la app SHOULD seguir la estética «Huerto» definida en los mockups.

## Flujo de trabajo y control de calidad

- Cada funcionalidad MUST seguir el flujo de Spec Kit (desarrollo guiado por especificaciones):
  especificar, aclarar lo ambiguo, planificar, dividir en tareas e implementar.
- Las especificaciones SHOULD citar los identificadores de requisitos y reglas (RF y RN).
- Lo que la clienta no haya definido (por ejemplo, pagos) MUST marcarse como pendiente y
  consultarse; MUST NOT presentarse como requisito.
- Antes de integrar un cambio, las pruebas aplicables MUST pasar y otra persona del equipo SHOULD
  revisarlo.
- Los commits (cambios guardados en git) MUST hacerlos las personas del equipo. Los asistentes de
  IA MUST NOT crear commits ni añadir autoría o `Co-Authored-By` en el repositorio.

## Governance

- Esta constitución prevalece sobre otras prácticas del proyecto. Si hay conflicto, MUST
  corregirse la especificación, el plan o el código, o enmendarse la constitución.
- Toda enmienda MUST indicar el cambio y su motivo, actualizarse con `/speckit-constitution`,
  contar con la aprobación del equipo e incluir un plan de adaptación si afecta trabajo hecho.
- La versión usa MAJOR.MINOR.PATCH: MAJOR para eliminar o redefinir principios de forma
  incompatible; MINOR para añadir o ampliar principios o secciones; PATCH para aclaraciones y
  correcciones sin cambio de significado.
- Cada plan MUST incluir la verificación de cumplimiento (*Constitution Check*) y cada revisión
  de cambios MUST comprobarla. Toda excepción MUST justificarse por escrito.
- Los principios marcados como NO NEGOCIABLE MUST NOT admitir excepciones.

**Version**: 1.0.0 | **Ratified**: TODO(RATIFICATION_DATE): pendiente de aprobación del equipo | **Last Amended**: 2026-11-30
