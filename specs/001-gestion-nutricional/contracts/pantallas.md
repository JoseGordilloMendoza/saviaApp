# Contrato de pantallas: SAVIA

**Fecha**: 2026-12-04 | **API**: [api.md](api.md)

Referencia visual: mockups de Figma revisados con la clienta. Estados de cada pantalla:

- **Funcional**: guarda y muestra datos reales.
- **Parcial**: funcional, con cálculos bloqueados que muestran "Pendiente de definición".
- **Estructura**: navegable, con campos deshabilitados y etiqueta "En desarrollo"; no guarda
  (research R-17).

## Portal web

| Pantalla | Estado | Requisitos |
|---|---|---|
| Ingreso, recuperar y cambiar contraseña | Funcional | FR-003 |
| Inicio | Funcional prevista, pendiente de implementación | FR-059, FR-001, FR-010 |
| Listado de pacientes | Funcional (cumplimiento "sin datos") | FR-008, FR-009 |
| Nuevo paciente y expediente | Funcional | FR-006, FR-007, FR-053 |
| Agenda | Funcional | FR-010 |
| Consulta · Resumen | Funcional | FR-012 |
| 1.1 Signos vitales | Funcional | FR-015 |
| 1.2 Historia clínica | Funcional | FR-016, FR-017 |
| 1.3 Medicamentos y suplementos | Funcional | FR-018 |
| 1.4 Exámenes clínicos | Funcional | FR-019, FR-055 |
| 1.5 Estilo de vida | Parcial (factores, METs) | FR-020, FR-021 |
| 2.1 Mediciones básicas | Parcial (clasificaciones, % grasa, peso ideal) | FR-022, FR-023 |
| 2.2 Composición corporal | Estructura | FR-024 a FR-026 |
| 2.3 Bioimpedancia, 2.4 Signos físicos, 2.5 Pruebas físicas | Estructura | P-05 |
| 3.1 Antecedentes dietéticos | Funcional | FR-057 |
| 3.2 Recordatorio de 24 horas | Funcional | FR-027 |
| 3.3 Frecuencia de consumo e IAS | Parcial (IAS) | FR-028 a FR-030 |
| 4.1 Diagnóstico PES | Funcional (sin borrador automático) | FR-034 |
| 4.2 Requerimientos | Funcional solo con ingreso manual; cálculo en estructura | FR-035, FR-049 |
| 4.3 Plan de alimentación (peso neto, crudo, cocido y medida casera; semáforo de cinco colores) | Funcional | FR-036 a FR-039 |
| 4.4 Plan rápido, 4.5 Cambio de hábitos, 4.6 Educación, 4.7 Actividad física | Estructura | P-06 |
| Módulo 5 · Monitoreo | Estructura | Versión posterior |
| Base de datos · Alimentos (con factores y medidas caseras), Recetas | Funcional | FR-031, FR-036, FR-054 |
| Base de datos · Exámenes clínicos (catálogo) | Funcional | FR-055 |
| Base de datos · Suplementos, Medicamentos, Ejercicios | Estructura | FR-031 |
| Catálogos y Complementos | Estructura | Versión posterior |
| Configuración · Semáforo | Funcional | FR-037 |
| Vista de impresión de la dieta (A4) | Funcional | FR-039 |

Elementos comunes de toda pantalla de consulta: menú lateral de íconos que se despliega al
pasar el cursor; columna derecha con cronómetro (hora de inicio y tiempo transcurrido), botón
"Terminar consulta", nota permanente y nota de la consulta; indicador de guardado.

### Inicio del portal

- Saluda a la nutricionista autenticada por su nombre.
- Muestra las citas de su espacio para el día actual en Lima, ordenadas por hora de inicio, con
  hora y nombre del paciente. El servidor verifica el acceso al espacio.
- Ofrece acceso a Agenda y Pacientes. Si no hay citas hoy, muestra un mensaje claro y conserva
  ambos accesos.
- Durante la carga muestra un indicador. Si falla la conexión, muestra un mensaje y permite
  reintentar.
- Mantiene el diseño visual del portal. Los escenarios de aceptación están en la historia 8 de
  [spec.md](../spec.md).

## App del paciente o tutor

| Pantalla | Estado | Requisitos |
|---|---|---|
| Ingreso | Funcional | FR-002, FR-003 |
| Recuperar contraseña | Funcional | FR-003 |
| Inicio (con selector de paciente para tutores) | Funcional | FR-041, FR-053 |
| Dieta del día | Funcional | FR-041 |
| Detalle de preparación | Funcional | FR-041 |
| Lista de compras | Funcional | FR-040 |
| Progreso, galería, cuestionario, perfil | Fuera de esta versión | FR-042 |

## Estados vacíos y errores obligatorios

- Paciente sin consultas: resumen con "Sin consultas registradas".
- App sin plan publicado: "Tu nutricionista aún no publica tu plan".
- Servidor iniciándose (Render Free): "Conectando con el servidor…" en lugar de un error.
- Sin conexión: el indicador de guardado muestra "Sin conexión, guardado en este equipo".
