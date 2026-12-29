# Data Model: SAVIA, plataforma de gestión nutricional

**Fecha**: 2026-12-04 | **Plan**: [plan.md](plan.md) | **Spec**: [spec.md](spec.md)

Convenciones para todas las entidades:

- Claves primarias UUID. Campos comunes: `creado_en`, `actualizado_en` y `version` (entero que
  sube en cada cambio, para detectar ediciones simultáneas, research R-06).
- **[T]**: la entidad lleva `nutricionista` y solo la ve su dueña (research R-04).
- **[H]**: la entidad guarda historial de cambios con autor y fecha (research R-05).
- **[C]**: la entidad cuelga de una `Consulta`; al crear una consulta nueva se copia desde la
  anterior como punto de partida.
- Unidades: talla en cm (1 decimal), peso en kg (1 decimal), energía en kcal, macronutrientes
  en g. Un valor desconocido se guarda nulo, nunca como cero.

## Diagrama de relaciones

```text
Usuario ─┬─ Nutricionista ─┬─ Paciente ─┬─ Consulta ─┬─ SignosVitales
         │                 │            │            ├─ HistoriaClinica ─ Cirugía / AntecedenteFamiliar / CondicionSalud
         │                 │            │            ├─ Medicamento / Suplemento
         │                 │            │            ├─ EstiloVida, AntecedentesDieteticos
         │                 │            │            ├─ MedicionBasica
         │                 │            │            ├─ Recordatorio24h ─ ItemRecordatorio
         │                 │            │            ├─ FrecuenciaConsumo
         │                 │            │            ├─ DiagnosticoPES, Requerimiento
         │                 │            │            ├─ NotaConsulta
         │                 │            │            └─ PlanAlimentacion ─ ComidaPlan ─ ItemPlan
         │                 │            ├─ ResultadoExamen, ReferenciaExamenPaciente
         │                 │            ├─ NotaPermanente, Cita, Consentimiento
         │                 │            └─ Tutor (menores) ── Usuario
         │                 ├─ Etiqueta, ExamenCatalogo, CondicionCatalogo
         │                 └─ Alimento (propios), Receta ─ IngredienteReceta
         └─ (paciente adulto o tutor: cuenta de la app)
Alimento (base común, sin nutricionista)
```

## Cuentas

### Usuario

| Campo | Tipo | Reglas |
|---|---|---|
| correo | texto | Único; es el usuario de ingreso |
| contraseña | hash | Validadores de Django |
| rol | enum | `administrador`, `nutricionista`, `paciente`, `tutor` |
| activo | booleano | Un administrador o la nutricionista desactiva cuentas |

### Nutricionista [H]

| Campo | Tipo | Reglas |
|---|---|---|
| usuario | 1 a 1 con Usuario | Rol `nutricionista`; creada solo por el administrador (FR-051) |
| nombres, especialidad, contacto | texto | Fijados al crearla en esta versión |
| logo | archivo | Bucket privado |
| limite_inferior | decimal | Entre gris y amarillo. Por defecto 80; menor que 90 (FR-037) |
| limite_superior | decimal | Entre rojo suave y rojo intenso. Por defecto 120; mayor que 110 |

## Pacientes

### Paciente [T][H]

| Campo | Tipo | Reglas |
|---|---|---|
| nombres, apellidos | texto | Obligatorios |
| fecha_nacimiento | fecha | Obligatoria; no futura. La edad en años y meses y el grupo etario se calculan |
| sexo | enum | `femenino`, `masculino`; obligatorio |
| dni | texto 8 dígitos | Obligatorio por ahora (P-10); único dentro del espacio |
| telefono, whatsapp, correo | texto | Al menos uno obligatorio |
| direccion, distrito, provincia, region, pais, motivo, anotaciones | texto | Opcionales |
| foto | archivo | Opcional |
| gestante, lactancia | booleano | Indicados por la nutricionista; solo si sexo es femenino |
| estado | enum | `activo`, `archivado`; archivar no borra nada |
| usuario_app | Usuario, opcional | Solo para pacientes de 18 años o más |

**Reglas**: menor de 18 años exige un Tutor y su Consentimiento antes de guardar (FR-053);
adulto exige su propio Consentimiento (FR-005). El grupo etario se calcula con la fecha de
nacimiento y la fecha de la consulta (FR-052); infante llega hasta los 4 años 11 meses y niño empieza a los 5.

### Tutor [T][H]

| Campo | Tipo | Reglas |
|---|---|---|
| nombres, dni, parentesco, telefono, correo | texto | Obligatorios salvo un medio de contacto |
| usuario_app | Usuario | Rol `tutor`; puede tener varios menores |
| pacientes | muchos a muchos con Paciente | Solo menores del mismo espacio |

### Consentimiento [T]

| Campo | Tipo | Reglas |
|---|---|---|
| paciente | Paciente | |
| otorgado_por | enum | `paciente` o `tutor` |
| tutor | Tutor, opcional | Obligatorio si lo otorga el tutor |
| version_texto | texto | Versión del texto de consentimiento aceptado (texto legal por definir, P-12) |
| fecha | fecha y hora | |

### Etiqueta [T]

`nombre` único por espacio, sin distinguir mayúsculas. Se crean con cada espacio las cinco
predefinidas (FR-009). Relación muchos a muchos con Paciente.

### Cita [T][H]

`paciente`, `inicio`, `fin`, `nota`. Se advierte (no se bloquea) si se cruza con otra cita del
mismo espacio. Las pasadas se conservan.

Inicio del portal reutiliza estas citas filtradas por nutricionista y fecha de inicio en Lima.
La vista muestra hora y nombre del paciente. No se añade una entidad ni se modifica el historial.

### NotaPermanente [T][H]

`paciente` (una por paciente), `contenido_html` limpiado en la API (research R-13).

## Consulta y módulos

### Consulta [T][H]

| Campo | Tipo | Reglas |
|---|---|---|
| paciente | Paciente | |
| numero | entero | Correlativo por paciente, empieza en 1, único con el paciente (FR-050) |
| fecha | fecha | |
| inicio, fin | fecha y hora | `fin` al pulsar "Terminar consulta"; duración = fin − inicio (FR-013) |
| grupo_etario | enum | Calculado al crearla y guardado (FR-052) |
| estado | enum | `abierta`, `terminada`; ambas siguen editables, con historial |

**Transiciones**: crear → `abierta` (copia los datos [C] de la consulta anterior) → "Terminar"
→ `terminada`. Una consulta terminada se puede corregir; cada cambio queda en el historial.

### NotaConsulta [T][C sin copia][H]

`consulta`, `contenido_html`. No se copia a la consulta siguiente; se puede buscar desde
consultas posteriores.

### SignosVitales [T][H]

`consulta`, `presion_sistolica`, `presion_diastolica` (mmHg), `glucosa_capilar` (mg/dL),
`frecuencia_cardiaca`, `otros` (JSON). Sin copia: se registran en cada consulta.

### HistoriaClinica [T][C][H]

`consulta`, `motivo` (texto largo), `antecedentes_personales` (texto largo). Hijas:

- **Cirugia**: `nombre` (de `CondicionCatalogo` tipo cirugía o texto libre agregado), `anio`
  opcional.
- **AntecedenteFamiliar**: `condicion`, `parentesco` (`madre`, `padre`, `hermano/a`, `tío/a`,
  `primo/a`, `abuelo/a`).
- **CondicionSalud**: `condicion`, `anio_diagnostico`.

### CondicionCatalogo [T opcional]

`nombre`, `tipo` (`enfermedad`, `cirugía`). Las filas sin nutricionista son la lista común
(P-16, incluye las tres pedidas en FR-017); las agregadas con "Agregar" pertenecen al espacio.

### Medicamento y Suplemento [T][C][H]

- Medicamento: `nombre_generico`, `marca`, `dosis`, `frecuencia`, `horario`, `tiempo_uso`.
- Suplemento: `tipo`, `descripcion`, `cantidad`, `frecuencia`, `tiempo_uso`.

Interacciones pendientes (P-15).

### Exámenes

- **ExamenCatalogo [T][H]**: `nombre`, `unidad`, `referencia_min`, `referencia_max`,
  `categoria` (`bioquímico`, `imagen`, `otro`), `tipo_resultado` (`numerico`, `curva`,
  `cualitativo`), `visible`. Cada espacio nuevo recibe la lista estándar de FR-055: 18
  análisis estándar (dos de ellos curvas; incluye orina, provisional) y en "otro" las heces y
  los exámenes de imágenes (categoría `imagen`). Unidades y referencias: P-07.
- **ReferenciaExamenPaciente [T][H]**: `paciente`, `examen`, `referencia_min`,
  `referencia_max`. Prevalece sobre el catálogo (FR-055).
- **ExamenPaciente [T]**: qué exámenes del catálogo se muestran para un paciente (FR-019).
- **ResultadoExamen [T][H]**: `paciente`, `examen`, `consulta` opcional, `fecha`, `valor`
  (exámenes `numerico`), `valores_curva` JSON con los minutos 0, 30, 60, 120 y 190 (por confirmar 180, P-07) (exámenes
  `curva`), `valor_texto` (exámenes `cualitativo`, como la forma de las heces),
  `referencia_min_usada`, `referencia_max_usada` (copiadas al registrar), `archivo` opcional
  (PDF o foto). Estado calculado (bajo, normal o alto) solo para valores numéricos con
  referencia; en las curvas, por cada minuto.

### EstiloVida [T][C][H]

`respuestas` (JSON validado con esquema versionado, research R-07): nivel educativo, ocupación,
hobbies, estrés 1–10 y comentario, sueño (horas) y comentario, motivación 1–10 y comentario,
alcohol, tabaco y drogas (tipo, cantidad, frecuencia).

Actividad física (columnas, porque alimenta cálculos):

| Campo | Tipo | Reglas |
|---|---|---|
| modo | enum | `estándar` o `específico` |
| nivel | enum | Seis niveles de FR-021 (modo estándar) |
| actividades | JSON | Lista de `{tipo, horas}` en múltiplos de 0,5 (modo específico) |

La API devuelve el factor según el sexo (bloqueado por P-03) y la suma de horas con lo que
falta o sobra para 24.

### AntecedentesDieteticos [T][C][H]

`respuestas` (JSON con esquema, FR-057): para cada pregunta (`dietas_previas`,
`abandono_dieta`, `facilidad_peso`, `alergias`, `intolerancias`) un `si_no` y un `comentario`;
`preferencias` (texto); `patron` (lista de tiempos de comida con `donde_come` y
`quien_prepara`). El detalle definitivo lo reenviará la clienta (P-05).

### MedicionBasica [T][H]

| Campo | Tipo | Reglas |
|---|---|---|
| consulta | Consulta | Sin copia |
| talla_cm | decimal 5,1 | 30,0 a 250,0; fuera de rango pide confirmación |
| peso_actual, peso_usual, peso_minimo, peso_maximo | decimal 5,1 kg | 1,0 a 400,0 |
| cintura, cadera, muneca | decimal 5,1 cm | |
| diametro_humeral | decimal 4,1 cm | |
| metodo_peso_ideal | enum, opcional | Lista por confirmar (P-03) |

`peso_inicial` no se guarda: es el `peso_actual` de la primera consulta. Los resultados
calculados (FR-023) se generan en la API y no se guardan, salvo el peso ideal elegido.

### Recordatorio24h e ItemRecordatorio [T][H]

`Recordatorio24h`: `consulta`. `ItemRecordatorio`: `tiempo_comida`, `alimento` o `receta`,
`cantidad_g`, copia de nutrientes al agregarse. Totales y porcentajes de macronutrientes los
calcula la API.

### FrecuenciaConsumo [T][H]

`consulta`, `respuestas` (JSON: frecuencia por fila de la estructura de grupos, P-02),
`version_estructura`. El puntaje IAS y su categoría los calcula la API cuando P-02 esté
resuelto.

### DiagnosticoPES [T][H]

`consulta`, `problema`, `etiologia`, `signos_sintomas`, `objetivo`, `metas` (lista),
`estado` (`borrador`, `confirmado`). Borrador automático solo para adultos y con reglas
pendientes (P-09); mientras tanto, se llena a mano.

### Requerimiento [T][H]

`consulta`, `energia_kcal`, `proteinas_g`, `carbohidratos_g`, `grasas_g`, `agua_ml`,
`origen` (`manual` en esta versión). Habilita la adecuación del plan (FR-049).

## Alimentos y recetas

### Alimento [T opcional][H]

| Campo | Tipo | Reglas |
|---|---|---|
| nutricionista | opcional | Nulo = base común de solo lectura (FR-054) |
| codigo_fuente | texto | Código de la tabla peruana, si aplica |
| nombre | texto | Búsqueda sin acentos ni mayúsculas |
| estado | enum | `crudo`, `cocido` (RN-04) |
| grupo | texto | Grupo de la tabla |
| energia_kcal, proteinas_g, carbohidratos_g, grasas_g, fibra_g | decimal por 100 g, nulos permitidos | Nulo = no disponible |
| otros_nutrientes | JSON | Resto de columnas de la tabla |
| porcentaje_rendimiento | decimal, nulo | Mayor que 0 y hasta 100. Peso neto = peso bruto × rendimiento / 100 (FR-040); tabla de dosificación (P-08) |
| factor_correccion | decimal, nulo | Mayor que 0. Peso cocido = peso crudo × factor (FR-040); tabla de dosificación (P-08) |
| crudo_equivalente | Alimento, opcional | Enlace cocido → crudo para la lista de compras |
| fuente | texto | Tabla Peruana de Alimentos 2025 (MINSA), edición y fecha de carga |

### FactorPropio [T][H]

`nutricionista`, `alimento` (de la base común), `factor_correccion`. Lo usa solo esa
nutricionista y prevalece sobre el de la base común, que no cambia (FR-054).

### MedidaCasera y EquivalenciaMedida [T opcional][H]

`MedidaCasera`: `nutricionista` (nulo = común: taza, ½ taza, ⅓ taza, ¼ taza, cucharada,
cucharita), `nombre`. `EquivalenciaMedida`: `medida`, `alimento`, `estado` (`crudo` o
`cocido`), `gramos`. La nutricionista agrega medidas y equivalencias propias (FR-036).

### Receta e IngredienteReceta [T][H]

`Receta`: `nombre`, `preparacion`, `porciones`. `IngredienteReceta`: `alimento`, `cantidad_g`.
Los nutrientes se calculan al vuelo; los planes guardan su propia copia.

## Plan de alimentación

### PlanAlimentacion [T][H]

| Campo | Tipo | Reglas |
|---|---|---|
| consulta | Consulta | |
| version | entero | Sube al crear una nueva versión desde un plan publicado |
| estado | enum | `borrador` → `publicado` → `reemplazado` |
| publicado_en | fecha y hora | |
| limites_semaforo | JSON | Copia de los límites al publicar (FR-037) |
| requerimiento | copia JSON | Copia de los requerimientos al publicar |

**Reglas**: un plan publicado no se edita; "Editar" crea una versión nueva en borrador. Solo el
último publicado es visible en la app (FR-038).

### ComidaPlan e ItemPlan [T]

`ComidaPlan`: `plan`, `dia` (1 a 7), `tiempo_comida`, `orden`. `ItemPlan`: `comida`, `tipo`
(`alimento` o `receta`), referencia de origen, `nombre`, `cantidad_g` (peso neto, base de los
nutrientes), `preparacion` y copia de los nutrientes (e ingredientes, si es receta) al
agregarse (RN-11). Al mostrarse se calculan el peso crudo, el peso cocido (con el factor de
corrección) y la medida casera (con la equivalencia); si falta el dato, se muestra "sin factor"
o "sin medida" (FR-036).

## Reglas de validación transversales

1. Toda consulta, actualización o borrado de una entidad [T] se resuelve dentro del espacio del
   usuario; un identificador ajeno responde 404.
2. Pacientes y tutores solo leen: su perfil, planes publicados, preparaciones y lista de
   compras de los pacientes vinculados.
3. El administrador no accede a ninguna entidad [T].
4. Ninguna migración borra columnas con datos clínicos sin copiar antes su contenido
   (constitución V).
