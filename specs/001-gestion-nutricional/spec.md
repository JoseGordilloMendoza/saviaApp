# Feature Specification: SAVIA, plataforma de gestión nutricional

**Feature Branch**: `001-gestion-nutricional`

**Created**: 2026-11-30

**Status**: Draft

**Input**: User description: "Lee CONTEXTO_SAVIA.md y genera la especificación (historias de
usuario, criterios de aceptación) basada en ese documento."

SAVIA tiene dos productos: un **portal web** para la nutricionista y una **app móvil** para sus
pacientes. Los códigos RN (regla de negocio) y RF (requisito funcional) son los del documento de
requerimientos de la clienta, tal como aparecen citados en `CONTEXTO_SAVIA.md`.

## Clarifications

### Session 2026-11-30

- Q: ¿Qué grupos de edad debe atender la primera versión? → A: Se registran todos y se
  identifica su grupo, con formularios comunes; los cálculos e interpretaciones automáticos se
  muestran solo para adultos de 18 a 59 años, sin gestación ni lactancia.
- Q: ¿Quién usa la app cuando el paciente es menor de edad? → A: El padre, madre o tutor tiene
  la cuenta vinculada, da el consentimiento y ve los datos de todo paciente menor de 18 años.
- Q: ¿De dónde saldrán los datos nutricionales de los alimentos? → A: El equipo carga las
  Tablas Peruanas de Composición de Alimentos como base común de solo lectura; cada
  nutricionista agrega sus propios alimentos, visibles solo para ella.
- Q: ¿Qué podrá configurar la nutricionista en los exámenes clínicos? → A: Agrega u oculta
  tipos de examen en su espacio y ajusta los valores de referencia por paciente; cada resultado
  conserva la referencia que tenía al registrarse.
- Q: ¿Qué límites tendrán los colores del semáforo de adecuación? → A: Por defecto, amarillo de
  80 % a menos de 90 % y de más de 110 % a 120 %, y rojo fuera de eso; cada nutricionista puede
  cambiar los límites de amarillo y rojo.

### Session 2026-12-04 (reunión de revisión de mockups con la clienta)

Fuentes: transcripción de la reunión y documento «Savia - Cambios de mockups». Respuestas dadas
por la clienta en la reunión.

- Q: ¿Cómo se guardan los datos y el historial? → A: Guardado automático mientras se trabaja,
  que resista un corte de luz; cada consulta se guarda por separado con fecha y número y se
  edita por separado; se puede revisar cualquier consulta anterior.
- Q: ¿Cómo se configuran los exámenes clínicos? → A: Hay un catálogo de exámenes en la base de
  datos de cada nutricionista, donde agrega exámenes (nombre y rango de referencia) y actualiza
  referencias para todos sus pacientes; además puede ajustar la referencia de un paciente sin
  afectar a los demás. La lista propuesta de 16 exámenes le parece bien.
- Q: ¿Qué datos lleva antecedentes dietéticos? → A: Solo preguntas sí/no con comentario:
  dietas previas sin prescripción, abandono de dieta, facilidad para subir o bajar de peso,
  alergias e intolerancias alimentarias; además preferencias y patrón de alimentación por
  tiempo de comida (dónde come y quién prepara). No tiene cálculos.
- Q: ¿Qué módulos se completan con el tiempo disponible? → A: Por el plazo (unas dos semanas
  para el entregable), la composición corporal, la bioimpedancia, los requerimientos y el plan
  de alimentación quedan solo con su estructura. Se terminan los módulos descriptivos, las
  mediciones básicas y el recordatorio de 24 horas.
- Q: ¿El entregable incluye la app del paciente? → A: Sí, portal y app (decisión del equipo
  del 2026-12-04, por confirmar con la clienta).

- Q: ¿Cómo quiere escribir las notas? → A: El espacio actual es muy pequeño. Un ícono de notas
  que abra una ventana grande sobre la pantalla, con formato como negrita, que se guarde solo. La
  división entre notas permanentes y notas de la consulta está bien.
- Q: ¿Cómo debe ser el gráfico del recordatorio de 24 horas? → A: Circular, con el total de kcal;
  al pasar el cursor sobre un sector se ven su porcentaje y sus gramos, y el sector se agranda.
  Se agregan alimentos y recetas.
- Q: ¿Qué cambios de diseño pide? → A: Íconos más grandes, de color y representativos (por
  ejemplo una balanza para las mediciones) y un cronómetro más atractivo, como un reloj.
- Q: ¿Cómo describir los niveles de actividad física? → A: Sedentario, menos de 2 horas de
  ejercicio por semana; activo, más de 2 horas al día; muy activo, más de 4 o 5 horas al día.
  Preguntó si los factores distinguen el sexo (sigue en P-03).

### Session 2026-12-05 (respuestas de la clienta a las preguntas pendientes)

Fuente: transcripción de la reunión. Respondió las preguntas 2 a 8; la respuesta a la 1 no está
en la transcripción y las preguntas 9 a 18 no se trataron.

- Q: ¿En qué categoría del IAS quedan 50,5 y 79,5? → A: Los puntajes se toman como enteros,
  redondeando hacia arriba: 50,5 cuenta como 51 (necesita cambios) y 79,5 como 80 (saludable).
- Q: ¿Aprueba los límites del semáforo? → A: Verde de 90 % a 110 % conforme. Pide cinco
  colores: gris por debajo de 80 %, amarillo de 80 % a menos de 90 %, verde de 90 % a 110 %,
  rojo suave de más de 110 % a 120 % y rojo intenso por encima de 120 %. Reemplaza los límites
  de la sesión 2026-11-30.
- Q: ¿Confirma la lista de exámenes estándar? → A: Sí, y agrega la curva de tolerancia a la
  glucosa y la curva de respuesta de insulina (mediciones en ayunas y a los 30, 60, 120 y 190
  minutos; por confirmar si es 180). En "Otros exámenes" van el examen de heces y los exámenes de
  imágenes; el de orina aparece en las dos listas y falta confirmar dónde va. La nutricionista
  puede agregar cualquier examen con sus rangos. Prevalece lo que dijo la clienta sobre lo que
  el equipo había supuesto.
- Q: ¿Qué tabla de alimentos se usa y de dónde salen los factores? → A: La Tabla Peruana de
  Alimentos 2025 del MINSA, de uso libre; la clienta la envía en Excel. Los factores salen de la
  tabla de dosificación, que también envía. El porcentaje de rendimiento convierte el peso bruto
  (lo que se compra) en peso neto (lo que se come); el factor de corrección convierte el peso
  crudo en cocido. Reemplaza el uso de esos términos en la versión anterior de FR-040.
- Q: ¿Qué hace la bioimpedancia? → A: Se registran los datos de la balanza; si se ingresan kg,
  el sistema calcula el porcentaje, y al revés. Los demás campos los reenvía la clienta.
- Q: ¿Qué es el plan rápido? → A: La IA propone un plan con las recetas de la base, según las
  calorías de cada tiempo de comida (repartidas en porcentajes) y los datos de la consulta
  (alergias, rechazos, preferencias); la nutricionista ajusta cantidades o cambia recetas.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Registrar y organizar pacientes (Priority: P1)

La nutricionista entra a su espacio privado, registra pacientes, los ubica en un listado y los
organiza con etiquetas.

**Why this priority**: Es la base de todo; sin pacientes no hay consulta, dieta ni seguimiento.

**Independent Test**: Con dos cuentas de nutricionista, registrar pacientes en una, encontrarlos
y etiquetarlos, y comprobar que la otra cuenta no puede verlos.

**Acceptance Scenarios**:

1. **Dado** el formulario de nuevo paciente, **Cuando** la nutricionista completa nombres,
   apellidos, fecha de nacimiento, sexo, DNI y un medio de contacto, registra el
   consentimiento y elige "solo guardar", **Entonces** el paciente aparece en su listado con la
   edad en años y meses.
2. **Dado** un formulario con un dato obligatorio o el consentimiento sin completar, **Cuando**
   intenta guardar, **Entonces** el sistema no guarda e indica qué falta.
3. **Dado** un formulario completo, **Cuando** elige "iniciar consulta ahora" o "agendar cita",
   **Entonces** el paciente se guarda y se abre la consulta o la agenda para ese paciente.
4. **Dado** un paciente registrado, **Cuando** le asigna dos o más etiquetas, predefinidas o
   propias, **Entonces** todas se ven en el listado.
5. **Dado** el listado, **Cuando** la nutricionista lo revisa, **Entonces** ve foto, nombre,
   edad, etiquetas, porcentaje de cumplimiento y fecha de la última consulta.
6. **Dado** un paciente del listado, **Cuando** lo selecciona, **Entonces** puede iniciar una
   consulta, revisar o editar su expediente, agendar una cita o archivarlo.
7. **Dado** un paciente de otra nutricionista, **Cuando** alguien intenta acceder a él por
   cualquier vía, **Entonces** el sistema lo rechaza sin revelar sus datos.
8. **Dado** un administrador, **Cuando** crea una cuenta de nutricionista, **Entonces** ella
   puede ingresar a un espacio propio y vacío.
9. **Dado** una persona sin cuenta, **Cuando** llega a la pantalla de ingreso, **Entonces** no
   puede registrarse como nutricionista.
10. **Dado** un administrador, **Cuando** intenta acceder a datos de pacientes, **Entonces** el
    sistema lo rechaza.
11. **Dado** un paciente menor de 18 años sin tutor o sin su consentimiento registrado,
    **Cuando** la nutricionista intenta guardarlo, **Entonces** el sistema no guarda e indica
    qué falta.

---

### User Story 2 - Realizar una consulta e historia clínica (Priority: P1)

La nutricionista inicia una consulta, ve un resumen del paciente y registra signos vitales,
historia clínica, medicamentos y suplementos, exámenes clínicos y estilo de vida.

**Why this priority**: La consulta es el trabajo central de la nutricionista y alimenta el
diagnóstico y el plan.

**Independent Test**: Iniciar una consulta de un paciente existente, completar los cinco
submódulos, cerrarla y verificar que los datos y la duración quedan guardados.

**Acceptance Scenarios**:

1. **Dado** un paciente registrado, **Cuando** inicia una consulta, **Entonces** se muestra un
   cronómetro que permanece visible en todos los módulos hasta que la consulta termina.
2. **Dado** una consulta abierta, **Cuando** la termina, **Entonces** queda registrada su
   duración.
3. **Dado** una consulta abierta, **Cuando** cambia de módulo, **Entonces** el menú muestra solo
   los submódulos del módulo activo.
4. **Dado** un paciente con datos previos, **Cuando** abre el resumen, **Entonces** ve los datos
   definidos en FR-012.
5. **Dado** la historia clínica, **Cuando** escribe una cirugía o condición que no está en las
   sugerencias, **Entonces** puede agregarla con el botón "agregar".
6. **Dado** un antecedente familiar, **Cuando** lo agrega, **Entonces** elige el parentesco y
   puede registrar varios, uno a uno.
7. **Dado** una condición de salud actual, **Cuando** la registra, **Entonces** puede indicar su
   año de diagnóstico.
8. **Dado** un examen con resultados en varias fechas, **Cuando** pulsa el ícono de gráfica de
   ese examen y señala un punto, **Entonces** ve solo la gráfica de ese examen, con el valor y
   la fecha; con "mostrar todas las gráficas" ve las de todos los exámenes del paciente.
9. **Dado** una nota permanente del paciente, **Cuando** abre otro módulo o una consulta
   posterior, **Entonces** sigue visible y editable; una nota de consulta solo aparece en su
   consulta y puede buscarse desde consultas posteriores.
10. **Dado** signos vitales, medicamentos o suplementos registrados, **Cuando** abre el
    resumen, **Entonces** ve esos datos.
11. **Dado** un dato clínico existente, **Cuando** lo modifica, **Entonces** queda registrado
    quién lo cambió y cuándo.
12. **Dado** un paciente con consultas anteriores, **Cuando** inicia y guarda una nueva,
    **Entonces** recibe el número siguiente con su fecha y las anteriores no cambian.
13. **Dado** un tipo de examen que no está en la lista, **Cuando** la nutricionista lo agrega,
    **Entonces** queda disponible solo en su espacio.
14. **Dado** un tipo de examen con resultados, **Cuando** lo oculta, **Entonces** deja de
    ofrecerse para nuevos registros y los resultados anteriores se siguen viendo.
15. **Dado** un resultado registrado, **Cuando** cambia el valor de referencia de ese paciente,
    **Entonces** el resultado anterior conserva su referencia y los nuevos usan la actual.
16. **Dado** que actualiza una referencia en el catálogo, **Cuando** registra resultados de
    cualquiera de sus pacientes sin referencia propia, **Entonces** se usa la nueva referencia.
17. **Dado** un paciente, **Cuando** abre sus exámenes, **Entonces** ve solo los exámenes
    elegidos para él y no la lista completa.
18. **Dado** una consulta en curso, **Cuando** se corta la luz o se cierra el navegador sin
    pulsar "guardar", **Entonces** al volver encuentra lo ingresado hasta pocos segundos antes.
19. **Dado** la actividad física en modo específico, **Cuando** las horas registradas no suman
    24, **Entonces** se muestra cuántas horas faltan o sobran; se aceptan medias horas (por
    ejemplo 1,5).

---

### User Story 3 - Evaluar el estado físico y antropométrico (Priority: P1)

La nutricionista registra medidas corporales y obtiene índices y composición corporal con su
interpretación.

**Why this priority**: Estas mediciones determinan el diagnóstico y los requerimientos.

**Independent Test**: Ingresar un juego de medidas de ejemplo y comparar cada resultado con
valores calculados y aprobados por la nutricionista.

**Acceptance Scenarios**:

1. **Dado** talla y peso actual de un adulto, **Cuando** abre los cálculos, **Entonces** ve el
   IMC (índice de masa corporal) y los demás índices para los que existan datos.
2. **Dado** un adulto con una primera consulta, **Cuando** registra peso en una consulta
   posterior, **Entonces** el peso inicial se completa solo y se muestra la variación respecto a
   él.
3. **Dado** un cálculo al que le faltan datos, **Cuando** se muestran los resultados,
   **Entonces** se indica qué dato falta y no se presenta un valor.
4. **Dado** varios métodos de peso ideal, **Cuando** elige uno, **Entonces** ese valor queda
   como el de referencia de la consulta y se muestran los kilos de diferencia con el peso
   actual: en rojo si es exceso y en otro color de advertencia si es déficit.
5. **Dado** la composición corporal de un adulto, **Cuando** elige qué quiere medir, **Entonces** el sistema
   resalta solo los perímetros, pliegues y diámetros necesarios.
6. **Dado** las medidas completas de un adulto, **Cuando** continúa, **Entonces** ve cada
   compartimiento en porcentaje y en kg, con interpretación bajo, promedio o alto.
7. **Dado** un paciente fuera del grupo adulto de FR-052, **Cuando** registra sus medidas,
   **Entonces** se guardan y se avisa que no hay cálculos ni interpretación automáticos para su
   grupo.
8. **Dado** un porcentaje de grasa calculado, **Cuando** lo revisa, **Entonces** ve su
   clasificación y, con el ícono de información, la escala completa según sexo.

---

### User Story 4 - Mantener alimentos y recetas (Priority: P1)

La nutricionista consulta y mantiene los alimentos y recetas con los que arma las dietas.

**Why this priority**: El plan de alimentación depende de valores nutricionales confiables.

**Independent Test**: Registrar un alimento crudo y otro cocido, crear una receta con ellos y
verificar sus valores nutricionales.

**Acceptance Scenarios**:

1. **Dado** la base de alimentos, **Cuando** busca por nombre, **Entonces** ve las coincidencias
   distinguiendo crudo de cocido.
2. **Dado** una receta con cantidades definidas, **Cuando** la guarda, **Entonces** se muestran
   su energía y macronutrientes calculados a partir de sus alimentos.
3. **Dado** una receta usada en una dieta asignada, **Cuando** la modifica, **Entonces** la dieta
   asignada no cambia.
4. **Dado** un alimento de la base común, **Cuando** la nutricionista intenta modificarlo o
   eliminarlo, **Entonces** el sistema no lo permite.
5. **Dado** un alimento agregado por una nutricionista, **Cuando** otra busca en la base,
   **Entonces** no lo encuentra.

---

### User Story 5 - Diagnosticar y planificar la alimentación (Priority: P1)

La nutricionista registra el diagnóstico PES (problema, causa, signos y síntomas), define los
requerimientos y arma un plan de alimentación que publica al paciente.

**Why this priority**: Es el resultado que el paciente recibe y la razón de la consulta.

**Independent Test**: Con un paciente que tenga datos de evaluación, registrar el diagnóstico,
fijar requerimientos, armar un día de dieta y publicarlo.

**Acceptance Scenarios**:

1. **Dado** una evaluación registrada de un adulto, **Cuando** abre el diagnóstico,
   **Entonces** recibe un borrador editable con objetivo y metas, que no queda confirmado hasta
   que ella lo apruebe.
2. **Dado** requerimientos de energía y macronutrientes ingresados a mano, **Cuando** arma el
   plan, **Entonces** se muestra la adecuación de cada nutriente. (El cálculo por gramos por kg
   de peso queda solo como estructura en esta versión, FR-049.)
3. **Dado** un plan en edición, **Cuando** agrega un alimento o una receta, **Entonces** los
   totales y la adecuación se actualizan.
4. **Dado** los límites por defecto, **Cuando** la energía o un macronutriente está por debajo
   de 80 %, **Entonces** se marca en gris; de 80 % a menos de 90 %, en amarillo; de más de
   110 % a 120 %, en rojo suave; y por encima de 120 %, en rojo intenso.
5. **Dado** un valor exactamente en 90 % o en 110 %, **Cuando** se evalúa, **Entonces** se
   marca en verde; exactamente en 80 %, en amarillo; exactamente en 120 %, en rojo suave.
6. **Dado** un plan no publicado, **Cuando** el paciente abre su app, **Entonces** no lo ve.
7. **Dado** un plan publicado, **Cuando** la nutricionista exporta la dieta, **Entonces** obtiene
   un PDF en hoja A4.
8. **Dado** que una nutricionista cambia su límite inferior (gris y amarillo) o superior (rojo
   suave y rojo intenso), **Cuando** evalúa un
   plan en edición, **Entonces** se aplican los nuevos límites solo en su espacio y el verde
   sigue siendo de 90 % a 110 %.
9. **Dado** un plan ya publicado, **Cuando** cambian los límites, **Entonces** conserva los
   colores con los que se publicó.

---

### User Story 6 - Seguir la dieta desde la app (Priority: P2)

El paciente ingresa a la app, revisa la dieta del día, abre el detalle de cada preparación y
genera su lista de compras.

**Why this priority**: Lleva el plan a la vida diaria; depende de que exista un plan publicado.

**Independent Test**: Con una cuenta de paciente y un plan publicado, ingresar, ver el día,
abrir una preparación y revisar la lista de compras.

**Acceptance Scenarios**:

1. **Dado** una cuenta vinculada a su nutricionista, **Cuando** el paciente ingresa, **Entonces**
   ve solo su propia información.
2. **Dado** un paciente que olvidó su contraseña, **Cuando** solicita recuperarla, **Entonces**
   puede definir una nueva mediante un medio registrado.
3. **Dado** un plan publicado, **Cuando** abre la dieta del día, **Entonces** ve las comidas del
   día y el detalle de cada preparación.
4. **Dado** un plan con alimentos cocidos, **Cuando** abre la lista de compras, **Entonces** las
   cantidades aparecen convertidas a crudo y ajustadas por las partes no comestibles.
5. **Dado** que no hay plan publicado, **Cuando** abre la dieta, **Entonces** ve un mensaje que
   lo explica.
6. **Dado** un paciente menor de 18 años, **Cuando** su tutor ingresa con la cuenta vinculada,
   **Entonces** ve la información del menor y de ningún otro paciente ajeno.

---

### User Story 7 - Evaluar la alimentación habitual (Priority: P2)

La nutricionista registra el recordatorio de 24 horas y la frecuencia de consumo, y obtiene el
Índice de Alimentación Saludable (IAS, puntaje de calidad de la dieta).

**Why this priority**: Enriquece el diagnóstico, aunque ya se puede planificar sin esta parte.

**Independent Test**: Registrar un recordatorio y una frecuencia de consumo de ejemplo y
comparar totales y puntaje con un cálculo aprobado.

**Acceptance Scenarios**:

1. **Dado** el recordatorio de 24 horas, **Cuando** agrega comidas y alimentos, **Entonces** ve
   la energía en kcal y un gráfico circular de proteínas, carbohidratos y grasas, cada uno con
   gramos y porcentaje.
2. **Dado** la frecuencia de consumo, **Cuando** la completa, **Entonces** las opciones aparecen
   en el orden: Diario, Casi diario, Semanal, Mensual y Nunca.
3. **Dado** los nueve grupos principales completos de un adulto, **Cuando** se calcula el IAS,
   **Entonces** los subgrupos desglosados no suman puntos.
4. **Dado** un puntaje de 50 o menos, de 51 a 79, o de 80 o más, **Cuando** se muestra el
   resultado, **Entonces** se clasifica como poco saludable, necesita cambios o saludable.
5. **Dado** un grupo principal sin responder, **Cuando** se intenta calcular el IAS,
   **Entonces** se indica que está incompleto.
6. **Dado** antecedentes dietéticos, **Cuando** responde "sí" a una pregunta, **Entonces**
   puede escribir su descripción.

---

### User Story 8 - Agendar citas y consultar el Inicio web (Priority: P2)

La nutricionista programa y revisa citas por día y hora. Al ingresar al portal, consulta las
citas del día desde Inicio y puede acceder a Agenda y Pacientes.

**Why this priority**: Organiza su trabajo y apoya el seguimiento periódico.

**Independent Test**: Crear, mover y consultar citas de pacientes de prueba. Ingresar con dos
cuentas de nutricionista y comprobar que cada Inicio muestra solo las citas de su espacio.

**Acceptance Scenarios**:

1. **Dado** un paciente, **Cuando** agenda una cita en fecha y hora, **Entonces** aparece en el
   calendario con su nombre y su edad.
2. **Dado** citas de meses anteriores, **Cuando** navega hacia atrás, **Entonces** siguen
   disponibles.
3. **Dado** un horario ocupado, **Cuando** agenda otra cita que se cruza, **Entonces** el sistema
   advierte el cruce antes de guardar.
4. **Dada** una nutricionista autenticada con citas para hoy, **Cuando** abre Inicio,
   **Entonces** ve un saludo con su nombre y las citas de su espacio para la fecha actual de Lima,
   ordenadas por hora de inicio, con hora y nombre del paciente.
5. **Dadas** citas de otra nutricionista o de otra fecha, **Cuando** abre Inicio, **Entonces** esas
   citas no aparecen en el resumen.
6. **Dado** que no tiene citas hoy, **Cuando** abre Inicio, **Entonces** ve un mensaje que indica
   que no hay citas para hoy y puede acceder a Agenda y Pacientes.
7. **Dado** que la información está cargando, **Cuando** abre Inicio, **Entonces** ve un indicador
   de carga. Si falla la conexión, ve un mensaje comprensible y puede reintentar.
8. **Dado** que está en Inicio, **Cuando** elige Agenda o Pacientes, **Entonces** se abre la
   sección correspondiente.

---

### User Story 9 - Dar seguimiento entre consultas (Priority: P3)

El paciente envía reacciones, fotos y cuestionarios; la nutricionista revisa la evolución, el
cumplimiento y a quién le toca control.

**Versión**: posterior (fuera de la primera versión).

**Why this priority**: Aporta continuidad una vez que consulta y plan funcionan.

**Independent Test**: Enviar desde la app una foto y un cuestionario, y verlos en el portal
junto con la evolución del paciente.

**Acceptance Scenarios**:

1. **Dado** una preparación del día, **Cuando** el paciente registra su reacción y una foto,
   **Entonces** su nutricionista puede verlas.
2. **Dado** un cuestionario asignado, **Cuando** el paciente lo responde, **Entonces** las
   respuestas quedan con su fecha.
3. **Dado** mediciones en varias consultas, **Cuando** abre la evolución, **Entonces** ve su
   cambio en el tiempo.
4. **Dado** un paciente cuya última atención fue hace 15 a 29 días, **Cuando** la nutricionista
   revisa el listado, **Entonces** figura con control virtual pendiente.
5. **Dado** un paciente cuya última atención fue hace 30 días o más, **Cuando** revisa el
   listado, **Entonces** figura con reevaluación presencial pendiente.

---

### User Story 10 - Reutilizar plantillas y configurar el perfil (Priority: P3)

La nutricionista guarda regímenes semanales, dietas diarias, tiempos de comida y cuestionarios
para reutilizarlos y mantiene su perfil. Los reportes quedan pendientes de definir (P-11).

**Versión**: posterior (fuera de la primera versión).

**Why this priority**: Ahorra tiempo, pero no impide atender pacientes.

**Independent Test**: Guardar una dieta diaria como plantilla, aplicarla a otro paciente y
actualizar el logo del perfil.

**Acceptance Scenarios**:

1. **Dado** una dieta diaria guardada, **Cuando** la aplica a un paciente y luego la ajusta,
   **Entonces** la plantilla original no cambia.
2. **Dado** su perfil, **Cuando** actualiza nombres, especialidad, contacto o logo, **Entonces**
   los cambios se reflejan en el portal.
3. **Dado** una sesión abierta, **Cuando** cambia su contraseña o cierra sesión, **Entonces** el
   sistema aplica la acción.

---

### User Story 11 - Proponer dietas con ayuda automática (Priority: P3)

La nutricionista pide una propuesta de dieta, generada por gramaje, por equivalentes o con
inteligencia artificial (IA), y la revisa antes de publicarla.

**Versión**: posterior (fuera de la primera versión).

**Why this priority**: Acelera el trabajo, pero requiere alimentos, recetas y planes maduros.

**Independent Test**: Pedir una propuesta, verificar que todos sus alimentos existen en la base
y que no llega al paciente sin aprobación.

**Acceptance Scenarios**:

1. **Dado** requerimientos definidos, **Cuando** pide una propuesta, **Entonces** recibe un
   borrador compuesto solo por alimentos y recetas de la base.
2. **Dado** un borrador sin aprobar, **Cuando** el paciente abre su app, **Entonces** no lo ve.
3. **Dado** que la base no permite cumplir los requerimientos, **Cuando** se genera la propuesta,
   **Entonces** el sistema lo informa y no inventa alimentos ni valores.

---

### Edge Cases

- DNI ya registrado en el mismo espacio: se advierte y no se crea un duplicado.
- Fecha de nacimiento futura: se rechaza.
- Paciente de 4 años y 10 u 11 meses: pertenece al grupo infante (la clienta confirmó que
  infante llega a menos de 5 años y niño empieza a los 5).
- Paciente que cambia de grupo entre consultas: cada consulta conserva el grupo que tenía en su
  fecha.
- Puntaje IAS entre 50 y 51 o entre 79 y 80: queda sin categoría (ver pendientes).
- Medida fuera de un rango plausible: se pide confirmación antes de guardar.
- Se pierde la conexión o se cierra la sesión durante una consulta: lo ya guardado se conserva
  y el cronómetro mantiene la hora de inicio.
- Paciente archivado: deja de mostrarse en el listado activo, conserva su historial y puede
  recuperarse.
- Etiqueta repetida: no se crea dos veces en el mismo espacio.
- Paciente sin ninguna consulta: no tiene peso inicial ni indicador de control pendiente.
- Dos ventanas editando la misma consulta: no debe perderse en silencio lo escrito en una de
  ellas (propuesta por validar).
- Paciente sin DNI (por ejemplo, extranjero atendido en línea): ver pendientes.

## Requirements *(mandatory)*

### Functional Requirements

#### Acceso, privacidad y trazabilidad

- **FR-001**: El sistema MUST dar a cada nutricionista un espacio privado e impedir que un
  usuario vea o modifique datos ajenos (RN-01, RN-02).
- **FR-002**: Cada paciente adulto, o el tutor de un menor, MUST ingresar con una cuenta
  vinculada a su nutricionista y acceder solo a la información propia o de los menores a su
  cargo.
- **FR-053**: Para todo paciente menor de 18 años, el padre, madre o tutor MUST dar el
  consentimiento (FR-005), tener la cuenta de la app y ver la información que corresponde al
  paciente. El menor MUST NOT tener cuenta propia. El sistema MUST registrar nombres, DNI,
  parentesco y contacto del tutor.
- **FR-003**: Los usuarios MUST poder iniciar sesión, cerrarla, cambiar y recuperar su
  contraseña.
- **FR-004**: El sistema MUST registrar los cambios clínicos y nutricionales con autor y fecha
  (RN-10).
- **FR-005**: El sistema MUST cumplir la Ley 29733 y el DS 016-2024-JUS: consentimiento
  registrado antes de tratar datos del paciente, cifrado, control por roles, auditoría y copias
  de seguridad.

#### Pacientes y agenda

- **FR-006**: El sistema MUST exigir al registrar: nombres, apellidos, fecha de nacimiento,
  sexo, DNI y al menos un contacto (teléfono, WhatsApp o correo); y mostrar la edad en años y
  meses.
- **FR-007**: El sistema MUST permitir como datos opcionales dirección, distrito, provincia,
  región, país, motivo breve y anotaciones, con las salidas "iniciar consulta ahora", "agendar
  cita" y "solo guardar".
- **FR-008**: El listado MUST mostrar los datos del escenario 5 de la historia 1 y permitir
  iniciar consulta, revisar o editar expediente, agendar cita y archivar.
- **FR-009**: El sistema MUST permitir varias etiquetas por paciente, ofrecer Control de peso,
  Paciente clínico, Paciente sano, Paciente fitness y Paciente online, y permitir crear otras.
- **FR-010**: El sistema MUST mostrar una agenda por día y hora, conservada en el tiempo, con
  nombre y edad del paciente.
- **FR-052**: El sistema MUST permitir registrar y atender pacientes de cualquier edad e
  identificar su grupo en la fecha de cada consulta: bebé menor (0 a 11 meses), bebé mayor (1
  año a 2 años 11 meses), infante (3 años a 4 años 11 meses), niño (5 a 11 años 11 meses),
  adolescente (12 a 17 años 11 meses), adulto (18 a 59 años 11 meses), adulto mayor (60 años o
  más), y gestante o mujer que da de lactar, según indique la nutricionista. Los índices, la
  composición corporal, las estimaciones de requerimientos, el IAS, el borrador del
  diagnóstico PES y las interpretaciones automáticas (FR-023, FR-024, FR-026, FR-030, FR-034)
  MUST mostrarse solo para adultos sin gestación ni lactancia. Para los demás, la nutricionista registra los datos y requerimientos con los
  formularios comunes.

#### Consulta, evaluación e historia clínica

- **FR-011**: La consulta MUST organizarse en cinco módulos (evaluación e historia clínica;
  física y antropométrica; dietética; intervención; monitoreo), mostrando solo los submódulos
  del módulo activo.
- **FR-012**: El resumen MUST mostrar: en el encabezado, "Peso actual" con su valor en kg al
  lado (igual que el cumplimiento), cumplimiento y número de consultas; presión arterial,
  glucosa capilar, todos los diagnósticos actuales, medicamentos, suplementos y actividad
  física; peso, talla, IMC, cintura y porcentaje de grasa; en intervención, la fase (déficit,
  superávit o balance, con su porcentaje), la energía de la dieta vigente una sola vez y sus
  proteínas, carbohidratos y grasas en gramos y porcentaje; y actividad reciente.
- **FR-013**: El sistema MUST medir la duración de cada consulta con un cronómetro visible que
  muestre la hora de inicio y el tiempo transcurrido.
- **FR-014**: El sistema MUST ofrecer notas permanentes del paciente, visibles en todas sus
  consultas, y notas propias de cada consulta. Ambas MUST editarse desde todos los módulos en
  un área amplia con formato básico (por ejemplo negrita), guardarse y poder consultarse en
  consultas posteriores. El área amplia MUST abrirse desde un ícono de notas, como una ventana
  grande sobre la pantalla.
- **FR-056**: El sistema MUST guardar automáticamente mientras la nutricionista trabaja, sin
  depender de un botón "guardar", y mostrar que los datos están guardados. Ante un corte de luz
  o de conexión, lo ingresado MUST conservarse salvo, como máximo, los últimos segundos.
- **FR-015**: El sistema MUST permitir registrar signos vitales, incluidas presión arterial y
  glucosa capilar.
- **FR-016**: La historia clínica MUST presentar en este orden: motivo de consulta (texto
  largo); cirugías previas (sugerencias y opción de agregar); antecedentes personales (texto
  largo); antecedentes familiares (búsqueda y parentesco: madre, padre, hermano/a, tío/a,
  primo/a, abuelo/a); y condición de salud actual (sugerencias, opción de agregar y año de
  diagnóstico).
- **FR-017**: Las condiciones sugeridas MUST incluir una lista de enfermedades comunes (P-16)
  que contenga además "Aparentemente sano/a", "Gastritis activa sin Helicobacter pylori" y
  "Gastritis activa con Helicobacter pylori". Cualquier condición no listada, incluidas las poco
  frecuentes como el lupus, MUST poder escribirse y agregarse. Las alergias alimentarias MUST
  NOT estar en la historia clínica: se registran en antecedentes dietéticos (FR-057).
- **FR-018**: El sistema MUST permitir registrar medicamentos (nombre genérico, marca, dosis,
  frecuencia, horario y tiempo de uso) y suplementos (tipo, descripción, cantidad, frecuencia y
  tiempo de uso). Cómo se avisan las interacciones con suplementos y alimentos está pendiente
  (P-15).
- **FR-019**: El sistema MUST permitir registrar resultados de exámenes clínicos con fecha,
  mostrar solo los exámenes elegidos para cada paciente y graficar su evolución: la gráfica de
  un examen se abre desde su ícono, y una opción muestra todas a la vez.
- **FR-055**: Cada nutricionista MUST tener un catálogo de exámenes en su base de datos, que
  parte de una lista estándar. Análisis estándar (18): hemograma completo, glucosa en ayunas,
  hemoglobina glicosilada HbA1c, insulina basal, perfil lipídico, perfil hepático, creatinina,
  urea, ácido úrico, TSH y T4 libre, ferritina, vitamina D, vitamina B12, albúmina, examen de
  orina, proteína C reactiva, y dos curvas: tolerancia a la glucosa y respuesta de insulina
  (un valor en ayunas y a los 30, 60, 120 y 190 minutos, según la clienta; ella pidió confirmar
  si el último es a los 180, P-07). Otros exámenes: examen de heces (componentes, parásitos y
  forma según la escala que entregará la clienta) y exámenes de imágenes. La clienta nombró el
  examen de orina en las dos listas y falta confirmar dónde va (P-07); mientras tanto queda en
  los análisis estándar. Fuentes: respuestas de la clienta en la reunión del 2026-12-05 y
  documento de cambios de maquetas, pantalla 1.4.
  En el catálogo, la nutricionista MUST poder agregar cualquier examen (nombre, unidad y
  rango de referencia), ocultarlos y actualizar referencias para todos sus pacientes. Además
  MUST poder ajustar la referencia de un paciente sin afectar a los demás; la referencia del
  paciente prevalece sobre la del catálogo. Cada resultado MUST conservar la referencia vigente
  al registrarse, y ocultar un examen MUST NOT borrar sus resultados.
- **FR-020**: Estilo de vida MUST registrar: nivel educativo (ninguno, primaria, secundaria,
  técnico, universitario, posgrado), ocupación y hobbies; estrés (1 a 10), horas de sueño y
  motivación (1 a 10), cada uno con comentarios; y alcohol, tabaco y drogas con tipo, cantidad y
  frecuencia. MUST NOT incluir todavía comidas ni quién cocina.
- **FR-021**: La actividad física MUST registrarse en modo estándar o específico. En el
  estándar, cada nivel (sedentario, muy poco activo, poco activo, moderadamente activo, activo,
  muy activo) MUST mostrar su factor según el sexo del paciente y una descripción breve que
  ayude a elegirlo (por ejemplo, sedentario: menos de 2 horas de ejercicio por semana). En el
  específico, cada actividad del día lleva tipo y horas según METs (unidad del gasto de
  energía), en pasos de media hora; el sistema MUST mostrar la suma y avisar cuánto falta o
  sobra para 24 horas.

#### Evaluación física, antropométrica y dietética

- **FR-022**: El sistema MUST registrar talla; peso actual, usual, mínimo, máximo e inicial
  (tomado de la primera consulta); circunferencias de cintura, cadera y muñeca; y diámetro
  humeral. La talla MUST registrarse y mostrarse siempre en centímetros, con decimales (por
  ejemplo 148,5 cm); la conversión a metros que pidan las fórmulas se hace internamente.
- **FR-023**: El sistema MUST calcular, en una sección desplegable: IMC; diferencia con el peso
  usual; variación (actual menos inicial); amplitud (máximo menos mínimo); riesgo
  cardiometabólico (cintura, cintura/talla, cintura/cadera); complexión; porcentaje de grasa
  estimado (RFM, índice antropométrico y promedio), con su clasificación y un ícono de
  información con la escala completa (bajo, atleta, fitness, promedio, saludable, alto y muy
  alto); y peso ideal por varios métodos seleccionables, entre ellos percentiles de Frisancho,
  porcentaje de grasa ideal e IMC, mostrando la diferencia en kg con el peso actual en lugar de
  repetir el valor. Los factores, fórmulas y escalas MUST usar los valores del sexo y la edad
  del paciente.
- **FR-024**: La composición corporal MUST permitir elegir entre masa grasa (4 o 7 pliegues),
  masa muscular, ósea, residual, agua corporal, circunferencia muscular del brazo y somatotipo,
  y resaltar solo las medidas necesarias.
- **FR-025**: El sistema MUST admitir estas medidas:
  - Perímetros: cabeza, cuello, brazo relajado y contraído, antebrazo, muñeca, tórax
    mesoesternal, cintura, umbilical, caderas, muslo, muslo medial, pantorrilla y tobillo.
  - Pliegues: bicipital, tricipital, subescapular, suprailíaco, abdominal, axilar, muslo
    frontal, pectoral, supraespinal y pantorrilla medial.
  - Diámetros: biestiloideo, femoral, humeral, bimaleolar, biacromial, tórax transverso, tórax
    anteroposterior, bicrestíleo y bitrocantérico.
- **FR-026**: Los compartimientos corporales MUST mostrarse en porcentaje y kg, con
  interpretación bajo, promedio o alto.
- **FR-057**: Antecedentes dietéticos MUST registrar, con respuesta sí/no y comentario: dietas
  previas sin prescripción, abandono de la dieta, facilidad para subir o bajar de peso,
  alergias alimentarias e intolerancias alimentarias; además, preferencias alimentarias y el
  patrón de alimentación por tiempo de comida (dónde come y quién prepara). No tiene cálculos.
- **FR-027**: El recordatorio de 24 horas MUST permitir agregar comidas, alimentos y recetas y
  mostrar la energía total (kcal) y un gráfico circular de macronutrientes con gramos y
  porcentaje de cada uno.
- **FR-058**: El gráfico del recordatorio MUST mostrar el total de kcal y, al pasar el cursor o
  enfocar un sector, su porcentaje y sus gramos, agrandando ese sector.
- **FR-028**: La frecuencia de consumo MUST usar el orden Diario, Casi diario (3 a 6 veces por
  semana), Semanal (1 a 2), Mensual (1 a 3 veces al mes) y Nunca o casi nunca.
- **FR-029**: La frecuencia de consumo MUST organizarse en grupos con un encabezado de solo
  texto (por ejemplo "Cereales, tubérculos y derivados" o "Carnes en general"), sus subgrupos
  sin calificación y, resaltada, la fila que cuenta para el IAS con su calificación (por
  ejemplo "Carnes rojas y vísceras" dentro de carnes, junto a carnes blancas: pollo y aves, y
  pescado). Los nombres MUST ser completos, como "Frutas frescas" y "Menestras o leguminosas".
  La estructura definitiva de grupos la reenviará la clienta (P-02).
- **FR-030**: El IAS MUST calcularse solo con los nueve grupos principales más el punto de
  variedad (2 puntos por recomendación diaria cumplida y 1 por semanal), y clasificar: hasta 50
  poco saludable, 51 a 79 necesita cambios, 80 o más saludable. Un puntaje con decimales MUST
  redondearse hacia arriba al entero antes de clasificarlo (50,5 cuenta como 51 y 79,5 como 80). Las filas que cuentan para el
  IAS MUST calificarse como adecuado o no adecuado; los subgrupos MUST NOT calificarse.

#### Alimentos, intervención y publicación

- **FR-031**: El sistema MUST mantener bases de recetas, alimentos, suplementos, medicamentos,
  exámenes clínicos y ejercicios físicos.
- **FR-032**: El sistema MUST tratar el alimento crudo y el cocido como registros nutricionales
  distintos (RN-04).
- **FR-054**: El sistema MUST ofrecer una base común de alimentos tomada de la Tabla Peruana de
  Alimentos 2025 del MINSA (uso libre), cargada por el equipo y de solo lectura para las
  nutricionistas. Cada nutricionista MUST poder agregar alimentos propios, visibles solo en su
  espacio, con su factor de corrección y su porcentaje de rendimiento. Si un alimento de la base
  común no tiene factor de corrección, la nutricionista MUST poder registrar el suyo, que vale
  solo en su espacio y no cambia la base común. Un valor nutricional ausente MUST mostrarse como no disponible y MUST NOT tratarse
  como cero.
- **FR-033**: Modificar una receta o plantilla MUST NOT alterar dietas ya asignadas (RN-11).
- **FR-034**: El diagnóstico PES MUST ofrecer un borrador automático editable, con objetivo y
  metas, que la nutricionista confirma. La IA MUST NOT emitir diagnósticos.
- **FR-035**: Los requerimientos nutricionales e hídricos MUST ubicarse en Intervención y
  permitir calcular macronutrientes también en gramos por kg de peso adecuado.
- **FR-036**: El plan de alimentación MUST permitir agregar alimentos y recetas. Cada alimento
  MUST mostrar su peso neto, su peso en crudo, su peso en cocido y su medida casera (taza y sus
  fracciones, cucharada, cucharita); la nutricionista MUST poder agregar medidas caseras
  propias. Los nutrientes se calculan siempre sobre el peso neto.
- **FR-037**: El sistema MUST evaluar la adecuación de energía y cada macronutriente con rango
  objetivo de 90 % a 110 % y un semáforo de cinco colores (RF-10.5). Por defecto: gris, menos
  de 80 %; amarillo, de 80 % a menos de 90 %; verde, de 90 % a 110 % inclusive; rojo suave, de
  más de 110 % a 120 %; rojo intenso, más de 120 %. Cada nutricionista MUST poder cambiar en su
  espacio el límite inferior (entre gris y amarillo, por debajo de 90 %) y el superior (entre
  rojo suave y rojo intenso, por encima de 110 %); el rango verde MUST NOT cambiar. Un plan publicado MUST conservar los límites con los que se
  publicó.
- **FR-038**: Solo los planes publicados por la nutricionista MUST ser visibles para el paciente.
- **FR-039**: El sistema MUST exportar la dieta a PDF en formato A4.
- **FR-040**: La lista de compras MUST expresar cada alimento en peso bruto (como se compra,
  con cáscara y partes que no se comen). Para eso MUST pasar de cocido a crudo con el factor de
  corrección (peso cocido = peso crudo × factor) y de peso neto a peso bruto con el porcentaje
  de rendimiento (peso neto = peso bruto × rendimiento; por ejemplo, arroz 100 % y mandarina
  95 %) (RF-11). Los valores salen de la tabla de dosificación que entrega la clienta.

#### App del paciente, seguimiento y complementos

- **FR-041**: La app MUST ofrecer inicio, dieta del día, detalle de preparación y lista de
  compras.
- **FR-042**: La app MUST permitir registrar reacciones y fotos, responder cuestionarios, ver
  mediciones y progreso, ver la galería de fotos y gestionar el perfil.
- **FR-043**: El portal MUST mostrar la evolución del estado nutricional y el cumplimiento de
  objetivos y metas.
- **FR-044**: El sistema MUST señalar control virtual desde 15 días sin atención y
  reevaluación presencial desde 30 días.
- **FR-045**: El sistema MUST permitir crear y reutilizar regímenes semanales, dietas diarias,
  tiempos de comida, cuestionarios y prescripciones de actividad física.
- **FR-046**: La nutricionista MUST poder editar su perfil (nombres, especialidad, contacto y
  logo).
- **FR-047**: El sistema MUST permitir dietas automáticas por gramaje y por equivalentes
  (porciones intercambiables de un grupo de alimentos), y un plan rápido: la IA reparte las
  calorías por tiempo de comida en porcentajes (por ejemplo 20 % desayuno, 50 % almuerzo y
  30 % cena), propone recetas de la base con calorías cercanas a cada tiempo y respeta las
  alergias, rechazos y preferencias de la consulta; la nutricionista ajusta cantidades o cambia
  recetas por otras de calorías parecidas (FR-048).
- **FR-048**: La IA MUST usar solo la base del sistema, MUST NOT inventar alimentos, cantidades
  ni valores, y sus propuestas MUST requerir aprobación de la nutricionista antes de publicarse
  (RN-09, RF-10.9, RF-13).

#### Alcance e historial por decidir

- **FR-049**: La primera versión (entregable de unas dos semanas) MUST incluir el portal web y
  la app, con las historias 1 a 8 (P1 y P2). Por pedido de la clienta, la composición
  corporal, la bioimpedancia, los signos físicos, las pruebas físicas, el cálculo de
  requerimientos y las bases de suplementos, medicamentos y ejercicios físicos (FR-031) MUST
  quedar solo con su estructura (pantallas sin cálculos ni guardado). El plan de
  alimentación MUST permitir agregar alimentos y recetas, sumar sus nutrientes y publicarse
  para la app; la adecuación se muestra solo si la nutricionista ingresa los requerimientos a
  mano (propuesta por validar, P-18). Las historias 9 a 11, el módulo 5 de la consulta y los
  requisitos FR-042 a FR-048 quedan para versiones posteriores: se conservan como referencia y
  MUST NOT planificarse todavía.
- **FR-050**: El sistema MUST conservar cada consulta con su fecha y su número correlativo por
  paciente. Una consulta nueva MUST NOT sobrescribir las anteriores; cada consulta se edita
  por separado y sus correcciones se registran según FR-004. La nutricionista MUST poder abrir
  cualquier consulta anterior. Confirmado por la clienta el 2026-12-04.
- **FR-051**: Solo un administrador MUST poder crear cuentas de nutricionista; no habrá registro
  público. El administrador MUST NOT ver ni modificar datos de pacientes.
- **FR-059**: Inicio del portal MUST saludar a la nutricionista autenticada y mostrar únicamente
  las citas de su espacio cuya hora de inicio corresponda al día actual en Lima. MUST ordenarlas
  por hora de inicio y mostrar la hora y el nombre del paciente. MUST ofrecer acceso a Agenda y
  Pacientes, indicar cuando no hay citas y mostrar estados de carga y error con opción de reintento.
  Los permisos de acceso a las citas MUST verificarse en el servidor según FR-001.

### Datos personales: uso y acceso

"Nutricionista" significa únicamente la responsable de ese paciente. Si el paciente es menor
de 18 años, donde dice "paciente" accede su tutor y no el menor.

| Dato | Para qué se usa | Quién puede verlo |
|---|---|---|
| Identificación y contacto, incluido DNI | Identificar y contactar | Nutricionista y paciente |
| Nombre del paciente y horario de la cita en Inicio | Mostrar la agenda del día | Nutricionista responsable |
| Nombres, DNI, parentesco, contacto y consentimiento del tutor | Identificar al responsable del menor | Nutricionista y tutor |
| Foto de perfil y fotos corporales o de comidas | Identificar y seguir avances | Nutricionista y paciente |
| Historia clínica, antecedentes familiares, signos, medicamentos y exámenes | Evaluar la salud | Nutricionista; el paciente, lo que se muestre en la app |
| Estilo de vida, incluido consumo de alcohol, tabaco y drogas | Evaluar riesgos y hábitos | Nutricionista |
| Condición de gestación o lactancia | Identificar el grupo y evitar cálculos que no corresponden | Nutricionista |
| Medidas, diagnóstico, requerimientos y dietas | Planificar y seguir el tratamiento | Nutricionista; el paciente, mediciones, progreso y dietas publicadas |
| Notas permanentes y de consulta de la nutricionista | Apoyar la atención | Nutricionista |
| Antecedentes dietéticos, alergias e intolerancias | Evaluar la alimentación y evitar riesgos | Nutricionista |
| Reacciones y cuestionarios | Seguimiento | Nutricionista y paciente |
| Datos profesionales de la nutricionista | Perfil y documentos | Nutricionista y sus pacientes; el administrador, los datos de la cuenta |

### Key Entities *(include if feature involves data)*

- **Administrador**: crea las cuentas de nutricionista; sin acceso a datos de pacientes.
- **Nutricionista**: dueña de un espacio privado; tiene perfil, logo y límites propios del
  semáforo.
- **Paciente**: pertenece a una nutricionista; datos personales, grupo etario, estado (activo o
  archivado), consentimiento, notas permanentes y, si usa la app, cuenta vinculada.
- **Nota**: texto con formato básico; permanente del paciente o propia de una consulta.
- **Tutor**: padre, madre o responsable de uno o varios pacientes menores; tiene la cuenta de
  la app y da el consentimiento.
- **Etiqueta**: clasifica pacientes; un paciente puede tener varias.
- **Cita**: fecha y hora de un paciente.
- **Consulta**: atención de un paciente con número, fecha, inicio, fin, grupo del paciente en
  esa fecha y registros de sus módulos; se conserva junto a las anteriores.
- **Historia clínica y estilo de vida**: antecedentes, condiciones con año, hábitos.
- **Examen clínico**: entrada del catálogo de la nutricionista (estándar o agregada, visible u
  oculta) con nombre, unidad y referencia; referencia propia por paciente; y resultados con
  fecha y la referencia usada.
- **Evaluación antropométrica y dietética**: medidas, consumo y resultados calculados.
- **Diagnóstico y requerimientos**: PES, objetivo, metas, energía, macronutrientes y agua.
- **Alimento**: origen (base común o propio de una nutricionista), estado crudo o cocido,
  valores nutricionales, factores de rendimiento y corrección.
- **Receta**: alimentos y cantidades.
- **Plantilla**: régimen, dieta diaria, tiempo de comida, cuestionario o actividad reutilizable.
- **Plan asignado**: copia fija de lo asignado a un paciente; borrador o publicado.
- **Registro de seguimiento**: reacción, foto, cuestionario o cumplimiento, con fecha.
- **Registro de auditoría**: quién cambió qué y cuándo.

## Success Criteria *(mandatory)*

### Measurable Outcomes

Los tiempos son metas iniciales que el equipo debe validar.

- **SC-001**: La nutricionista registra un paciente con datos obligatorios en menos de 3 minutos.
- **SC-002**: El 100 % de los intentos de acceder a datos de otro espacio o paciente se rechaza.
- **SC-003**: El 100 % de los cálculos coincide con casos de referencia aprobados por la
  nutricionista, incluidos los valores límite.
- **SC-004**: La nutricionista arma y publica un día de dieta, con adecuación visible, en menos
  de 15 minutos.
- **SC-005**: El paciente llega a la dieta del día en menos de 30 segundos tras abrir la app.
- **SC-006**: Ninguna dieta asignada cambia al editar recetas o plantillas.
- **SC-007**: Ninguna propuesta de IA llega al paciente sin aprobación, ni contiene alimentos
  ajenos a la base.
- **SC-008**: Al menos 9 de cada 10 usuarios de prueba completan su tarea principal al primer
  intento.
- **SC-009**: El 95 % de las pantallas carga en 3 segundos o menos y el 95 % de las búsquedas
  responde en 2 segundos o menos.
- **SC-010**: Disponibilidad mensual de 99,9 %, pérdida máxima de 15 minutos de datos y
  recuperación en 4 horas o menos.
- **SC-011**: En los casos de prueba de Inicio, el 100 % de las citas mostradas corresponde al
  espacio de la nutricionista y al día actual en Lima. Los casos sin citas, de carga, de error y
  de navegación cumplen los escenarios de aceptación de la historia 8.

## Assumptions

- El texto visible está en español; el portal se usa en computadora y el plan de alimentación
  también en tablet y teléfono; la app funciona en Android e iOS.
- Se requiere conexión a internet; el uso sin conexión no forma parte de esta especificación.
- Los mockups revisados con la clienta en la reunión de diciembre de 2026 sirven de referencia;
  si difieren, rige este documento. La clienta pidió además íconos más grandes y
  representativos (por ejemplo una balanza para mediciones), más elementos visuales en los
  módulos y un cronómetro con mejor diseño; son cambios de diseño sin efecto en los requisitos.
- Según la clienta, el producto es un prototipo para presentar a una clínica, que decidirá si
  se completa. El plazo restante es de unas dos semanas.
- El tratamiento de datos de menores (FR-053) debe verificarse con la norma vigente y la
  clienta. Son propuestas por validar: pedir el DNI del tutor, permitir un tutor para varios
  menores y que, al cumplir 18 años, termine su acceso y el paciente dé su propio
  consentimiento.
- El borrador automático del diagnóstico PES se basa en reglas definidas por la nutricionista y
  no en IA.
- "Requiere seguimiento" sigue la propuesta de la clienta (15 y 30 días).
- Son propuestas de esta especificación, por validar: registrar el consentimiento al crear al
  paciente, las advertencias por cruce de citas, DNI duplicado y medidas poco plausibles, el
  rechazo de fechas futuras, la recuperación de archivados y las metas SC-001, SC-004, SC-005 y
  SC-008.
- **Decisiones del 2026-11-30**, por confirmar con la clienta: la primera versión cubre P1 y
  P2 (FR-049), cada consulta se conserva (FR-050) y un administrador crea las cuentas (FR-051).
- En la primera versión, el cumplimiento y la actividad reciente que dependan del seguimiento
  se muestran "sin datos"; las comidas del plan se arman sin plantillas reutilizables. Ambos
  puntos son propuestas por validar.
- Una consulta nueva parte de los últimos antecedentes registrados, y editarlos no cambia las
  consultas anteriores (propuesta por validar).
- Al actualizar una referencia en el catálogo de exámenes, los resultados ya registrados
  conservan la anterior (propuesta por validar, coherente con la constitución).
- Como la edición del perfil (FR-046) es posterior, en la primera versión los datos de la cuenta
  se fijan al crearla (propuesta por validar).
- **Fuera de alcance**: pagos (la clienta no los ha definido).

### Pendientes por definir

No son requisitos hasta que la clienta los aclare. Bloquean la parte indicada.

| N.º | Pendiente | Afecta |
|---|---|---|
| P-01 | Datos y cálculos propios de los grupos distintos del adulto (versiones posteriores). La clienta marcó los grupos etarios como importantes | FR-052 |
| P-02 | Tabla de grupos y puntajes del IAS, que la clienta enviará con la nueva estructura (el redondeo ya está resuelto) | FR-029, FR-030 |
| P-03 | Fórmulas, fuentes y puntos de corte de las mediciones básicas, factores de actividad por sexo (OMS) y METs. La clienta enviará las tablas por edad y sexo, y los METs en PDF para pasarlos a formato editable | FR-021, FR-023, FR-024, FR-026, FR-035 |
| P-05 | Campos de bioimpedancia, signos físicos y pruebas físicas (quedan solo con estructura; en bioimpedancia ya se sabe que kg y % se calculan entre sí). La clienta reenviará los campos y el detalle de antecedentes dietéticos | Módulo 2, FR-057 |
| P-06 | Estructura de cambio de hábitos, educación nutricional, prescripción de actividad física (con cálculos), cuestionario de seguimiento, cumplimiento de actividad, seguimiento de educación y coaching, que la clienta enviará. El plan rápido ya está descrito en FR-047 | Módulos 4 y 5 |
| P-07 | Unidades y valores de referencia de los exámenes estándar; escala de forma de las heces; confirmar si la última medición de las curvas es a los 180 minutos (la clienta dijo 190); confirmar si el examen de orina va en los análisis estándar o en «Otros exámenes» | FR-019, FR-055 |
| P-08 | Envío de la Tabla Peruana de Alimentos 2025 en Excel y de la tabla de dosificación (porcentaje de rendimiento y factor de corrección). Edición y permiso de uso ya confirmados | FR-036, FR-040, FR-054 |
| P-09 | Reglas del borrador PES | FR-034 |
| P-10 | Documento de identidad de pacientes sin DNI | FR-006 |
| P-11 | Contenido de reportes y notificaciones | Historias 9 y 10 |
| P-12 | Plazo de conservación y eliminación de datos personales | FR-005 |
| P-13 | Si los requisitos citados (RF y RN) tienen más condiciones en el documento original, que no está en el repositorio | Todo |
| P-14 | Cómo se calcula el porcentaje de cumplimiento del paciente | FR-008, FR-012, FR-043 |
| P-15 | Lista de interacciones de medicamentos con suplementos y alimentos, que tiene la clienta, y cómo se avisan | FR-018 |
| P-16 | Lista de enfermedades comunes para las sugerencias | FR-017 |
| P-17 | Escala de clasificación del porcentaje de grasa por sexo (y edad, si aplica) | FR-023 |
| P-18 | Confirmar con la clienta que el plan de alimentación funciona sin cálculo automático de requerimientos, para que la app tenga una dieta que mostrar | FR-049, historias 5 y 6 |
