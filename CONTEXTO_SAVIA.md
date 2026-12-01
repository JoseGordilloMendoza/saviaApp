# SAVIA · Contexto del proyecto para continuar en otro asistente (Claude Code / Codex)

Actualizado: 25 de noviembre de 2026.
Escrito desde una conversación larga con Claude (claude.ai). Este archivo reúne todo lo necesario para retomar sin volver a explicar el proyecto.

## 0. Cómo usar este archivo

Pega o adjunta este archivo al inicio de la conversación nueva y di qué quieres hacer. Sugerencia de primer mensaje:

> Lee CONTEXTO_SAVIA.md. Es el traspaso del proyecto SAVIA. Quiero trabajar en: [frente o tarea].

**Sobre la persona (Jorge Luis Escobedo Ocaña)**
- Estudiante del último semestre de Ingeniería de Sistemas (UNSA, Arequipa, Perú). Trabaja en equipo; la clienta final es una nutricionista.
- Responder en español, con respuestas claras y precisas, y explicando entre paréntesis los términos difíciles.
- Él hace sus propios commits de git. El asistente no debe hacer commits ni dejar nada relacionado con el asistente en su GitHub (ni autoría ni "Co-Authored-By").
- No tiene control directo sobre Figma desde la conversación; solo mira lo que el asistente hace allí. Para mostrarle algo, enviarle imágenes o links.

**Qué NO está en esta carpeta**
- Los scripts generadores de los mockups (Python/HTML) viven en el entorno de Claude en la nube, no en la laptop de Jorge. Si se necesitan, hay que pedirlos aparte.
- Los PDFs originales de la clienta (requerimientos, estructura del software, stack) están en las conversaciones; no se copiaron aquí. Su contenido relevante está resumido abajo.

---

## 1. El proyecto en breve

- **SAVIA**: plataforma de gestión nutricional con **portal web para nutricionistas** y **app móvil para sus pacientes**.
- **Cliente:** una nutricionista en Perú (nombre por completar). Entregó: documento de requerimientos funcionales y no funcionales (43 págs.), documento «Estructura del software (por completar)» (4 págs.) y un documento de stack tecnológico propuesto (2 págs.).
- **Momento:** el equipo se repartió el trabajo el 8 de noviembre de 2026. Jorge ha trabajado el frente de **mockups en Figma** y la documentación asociada.
- **Aún sin definir (a noviembre de 2026):** plazo, presupuesto, tamaño del equipo y modelo comercial (herramienta para un cliente o plataforma para varios). Pagos está sin definir por la clienta.
- **Dato de la clienta del 23 de noviembre:** entregó un documento de comentarios (COMENTARIOS) sobre los mockups; está resumido en la sección 7. **Todavía no se aplicó ningún cambio a los mockups a partir de esos comentarios.**

### Usuarios y reglas de negocio importantes
- **Usuarios:** nutricionista (web) y paciente (app móvil, con cuenta vinculada a su nutricionista).
- **Aislamiento:** cada nutricionista es dueña de su espacio y sus datos; nadie ve datos ajenos (RN-01, RN-02). Término técnico: *tenant* (espacio privado de un nutricionista).
- **Crudo y cocido** son registros nutricionales distintos (RN-04). La lista de compras convierte cocido a crudo con *factor de rendimiento* (cambio de peso por la cocción) y descuenta partes no comestibles con *factor de corrección* (RF-11).
- **Adecuación de dietas:** 90 % a 110 % en energía y en cada macronutriente, con semáforo verde, amarillo y rojo (RF-10.5).
- **IA:** no inventa alimentos, cantidades ni valores; solo usa la base del sistema; no diagnostica; la nutricionista aprueba antes de publicar (RN-09, RF-10.9, RF-13).
- **Versiones:** cambiar una receta no altera dietas ya asignadas (RN-11); los cambios clínicos y nutricionales se registran (RN-10).
- **Seguridad y ley:** HTTPS, cifrado, roles, auditoría y copias. Ley 29733 de protección de datos personales y su reglamento (DS 016-2024-JUS, vigente desde marzo de 2025).
- **Metas iniciales (a validar con presupuesto):** pantallas en 3 s o menos, búsquedas en 2 s, API p95 en 500 ms (el 95 % de las respuestas tarda menos), disponibilidad 99,9 % mensual, pérdida máxima de datos 15 min (RPO), recuperación en 4 h (RTO).

### Stack tecnológico propuesto (documento de la clienta/equipo)
| Capa | Tecnología |
|---|---|
| Frontend web | React + TypeScript + Vite, Tailwind CSS + shadcn/ui |
| Backend | Django + Django REST Framework (API central para web y móvil, permisos y cálculos nutricionales) |
| Base de datos | Supabase (PostgreSQL), plan Free |
| App móvil | Flutter + Dart (Android e iOS) |
| Despliegue | Cloudflare Pages (web), Render (API Django, puede suspenderse por inactividad en plan Free), Supabase (BD y almacenamiento) |

Confirmado el 25 de noviembre de 2026: rige el stack de la tabla (el más reciente). La sugerencia anterior de Next.js + NestJS queda descartada.

**Método de trabajo:** el equipo piensa usar Spec Kit (desarrollo guiado por especificaciones). Aún no está instalado y la carpeta todavía no es un repositorio git.

---

## 2. Estructura del software que definió la clienta

**A. Menú principal:** 1 Inicio (Mi perfil: nombres, especialidad, contacto, logo) · 2 Pacientes (Nuevo paciente, Listado → Consulta nutricional, Agenda de citas) · 3 Base de datos (recetas, alimentos, suplementos, medicamentos, exámenes clínicos, ejercicios físicos) · 4 Catálogos (regímenes semanales, dietas diarias, tiempos de comida, cuestionarios, prescripciones de actividad física) · 5 Complementos (dietas automáticas por gramaje/equivalentes, IA, reportes, pagos) · 6 Configuración (datos, logo, contraseña) · 7 Cerrar sesión.

**B. Pacientes**
- Nuevo paciente: datos obligatorios (nombres, apellidos, fecha de nacimiento con edad en años y meses, sexo, DNI, contacto por teléfono/WhatsApp/correo) y adicionales (dirección, distrito, provincia, región, país, motivo breve, anotaciones). Salidas: iniciar consulta ahora, agendar cita, solo guardar.
- Listado: fotos, nombres, etiquetas. Al clicar un paciente: iniciar consulta, revisar/editar expediente, agendar cita, pagos, archivar.
- Agenda: calendario por día y hora, que se conserve con el tiempo.

**C. Consulta nutricional (menú secundario lateral).** 5 módulos independientes; solo se despliegan los submódulos del módulo activo; la información se agrupa en 3 columnas (referencia: app Eat Smart).
1. **Evaluación e historia clínica:** 1.1 Signos vitales · 1.2 Historia clínica · 1.3 Medicamentos y suplementos · 1.4 Exámenes clínicos · 1.5 Estilo de vida.
2. **Evaluación física y antropométrica:** 2.1 Mediciones básicas e índices · 2.2 Composición corporal antropométrica · 2.3 Composición corporal por bioimpedancia · 2.4 Signos físicos · 2.5 Pruebas físicas.
3. **Evaluación dietética:** 3.1 Antecedentes dietéticos · 3.2 Recordatorio de 24 horas · 3.3 Frecuencia de consumo · 3.4 Requerimientos nutricionales e hídricos (la clienta pidió moverlo a Intervención).
4. **Intervención nutricional:** 4.1 Diagnóstico PES (problema, etiología, signos y síntomas; se genera automático pero editable; incluye objetivo y metas) · 4.2 Plan de alimentación · 4.3 Plan de alimentación rápido · 4.4 Cambio de hábitos · 4.5 Educación nutricional · 4.6 Prescripción de actividad física.
5. **Monitoreo nutricional:** 5.1 Cuestionario de seguimiento · 5.2 Cumplimiento de actividad física · 5.3 Evolución del estado nutricional · 5.4 Galería de fotos (alimentos y corporales) · 5.5 Seguimiento de educación nutricional · 5.6 Cumplimiento de objetivos y metas · 5.7 Coaching nutricional.

**D. Base de datos / E. Catálogos / F. Complementos:** como en el menú principal (F incluye Pagos).

---

## 3. Trabajo de diseño hecho (mockups en Figma)

### Dónde está
- **Archivo Figma:** `SAVIA – Mockups tanda 1`, clave `L7jAZkST3d5dQft0ZdkVJM`, en la cuenta jescobedooc@unsa.edu.pe (plan Education), equipo "Los BOTIS".
- URL base: `https://www.figma.com/design/L7jAZkST3d5dQft0ZdkVJM/SAVIA-%E2%80%93-Mockups-tanda-1`
- Las versiones antiguas (v1) y las páginas vacías se borraron. Solo existe la versión v2.

### Páginas (ids de Figma)
| Página | Id | Contenido |
|---|---|---|
| Fundamentos y componentes | 19:47 | Fundamentos visuales |
| Piloto · Nueva estética (referencia) | 63:2 | 3 pantallas piloto de la estética |
| **v2 · Web del nutricionista** | 79:2 | 8 secciones, 33 pantallas |
| **v2 · App del paciente** | 91:2 | 3 secciones, 11 pantallas |

Cada sección es un nodo SECTION de Figma que agrupa pantallas (en la guía se llaman "layers": página → sección → pantalla). **Web y app están cada una en una sola página** porque los vínculos de un prototipo de Figma solo conectan pantallas de la misma página.

### Web (79:2)
- **1 · Inicio, pacientes y agenda** (152:2): Inicio 66:2, Listado 68:2, Nuevo paciente 67:2, Agenda 69:2.
- **2 · Consulta · 1 Evaluación e historia clínica** (152:3): Resumen 70:2, Signos vitales 1.1 71:2, Historia clínica 1.2 92:2, Medicamentos 1.3 106:2, Exámenes 1.4 93:2, Estilo de vida 1.5 107:2.
- **3 · Consulta · 2 Antropometría y 3 Evaluación dietética** (152:4): 2.1 72:2, 2.2 108:2, 3.2 94:2, 3.3 109:2, 3.4 73:2.
- **4 · Consulta · 4 Intervención nutricional** (152:5): PES 74:2, Plan escritorio 75:2, Plan rápido 95:2, Actividad física 4.6 110:2.
- **5 · Consulta · 5 Monitoreo** (152:6): Evolución 5.3 96:2, Cumplimiento 5.6 111:2.
- **6 · Base de datos y Catálogos** (152:7): Alimentos 97:2, Recetas 105:2, Régimen 98:2, Dietas diarias 112:2, Cuestionarios 99:2.
- **7 · Complementos y Configuración** (152:8): Dietas automáticas 100:2, Asesor IA 101:2, Reportes 102:2, Configuración 103:2.
- **8 · Otros formatos** (152:9): Plan en tablet 76:2 (820 px), Plan en teléfono 77:2 (390 px), PDF de la dieta 80:2 (hoja A4).

### App (91:2)
- **A · Acceso** (152:10): Ingreso 82:2, Recuperar contraseña 114:2.
- **B · Dieta del día** (152:11): Inicio 83:2, Dieta del día 84:2, Detalle de preparación 85:2, Reacción y foto 86:2, Lista de compras 113:2.
- **C · Progreso, fotos y cuenta** (152:12): Mediciones y progreso 87:2, Galería de fotos 88:2, Cuestionario de seguimiento 89:2, Perfil y notificaciones 90:2.
- Diseñada para 390 px de ancho; barra inferior con 4 pestañas: Inicio, Dieta, Progreso, Perfil.

### Prototipos interactivos (clicables)
- **Web:** https://www.figma.com/proto/L7jAZkST3d5dQft0ZdkVJM/SAVIA-%E2%80%93-Mockups-tanda-1?node-id=66-2&p=f&t=WCxZdqXr2IDmjySw-1&scaling=min-zoom&content-scaling=fixed&page-id=79%3A2&starting-point-node-id=66%3A2&show-proto-sidebar=1
- **App:** https://www.figma.com/proto/L7jAZkST3d5dQft0ZdkVJM/SAVIA-%E2%80%93-Mockups-tanda-1?node-id=82-2&p=f&t=ayP1nuFjuJeqm3JB-1&scaling=min-zoom&content-scaling=fixed&page-id=91%3A2&starting-point-node-id=82%3A2&show-proto-sidebar=1
- 491 vínculos en total (441 web + 50 app), 0 rotos (verificado por estructura; no se probó el clic real en modo presentación).
- Puntos de partida (flow starting points): web 66:2 "Web · Inicio del nutricionista" (más 76:2, 77:2 y 80:2); app 82:2 "App · Ingreso de la paciente", 89:2 "App · Cuestionario semanal" y 113:2 "App · Lista de compras".
- Pantallas que no se alcanzan por vínculos (a propósito): 76:2, 77:2, 89:2, 113:2 (se abren como punto de partida). El PDF 80:2 no tiene vínculos de salida.

### Cómo se hizo (para poder repetirlo o editar)
- Las pantallas son **marcos, textos y vectores editables** (no son componentes de Figma). Las ilustraciones de platos son originales (SVG) y los datos son ficticios.
- Los vínculos del prototipo se crearon con la API de plugins de Figma: `node.setReactionsAsync([{trigger:{type:'ON_CLICK'}, actions:[{type:'NODE', destinationId, navigation:'NAVIGATE', transition:{type:'DISSOLVE', duration:0.2, easing:{type:'EASE_OUT'}}}]}])` y `page.flowStartingPoints`.
- Las zonas clicables se detectaron por texto (por ejemplo el menú lateral por los números de módulo "1".."5" y "1.1".."5.6") y se subió por los padres hasta un contenedor de tamaño razonable.
- Para ver una pantalla desde el asistente se usó una captura (screenshot) de Figma; la URL de captura es de corta vida.
- Los generadores (Python → HTML → importación a Figma) están en el entorno de Claude: `figma_kit.py`, `figma_piloto2.py`, `v2_t1.py`…`v2_t4.py`, `names.json`. No están en esta carpeta.

### Estética «Huerto» (decisión de diseño)
Jorge pidió una estética más propositiva y menos genérica, con composición distinta según el tipo de pantalla, sin perder la elegancia y pulcritud.
- **Colores:** bosque `#12372A` (principal oscuro), verde `#2F6B3F`, salvia `#DCE9DD`, fondo `#EEF3EE`, tinta `#14211A`, texto secundario `#5E6F64`, línea `#D5E0D6`, ají `#F2B230` (acento), palta `#D9E8B4`, palta oscura `#C7DB9A`, crema `#FFF8EA`. Apoyo: azul `#2F6DB3`, naranja `#C2691A`, morado `#7E57B0`.
- **Estados:** ok `#E1F0E3` / `#1B6B34`; aviso `#FBE7B5` / `#6B4A00`; error `#FBDADA` / `#A32424`; info `#DCEAF8` / `#1F4E86`.
- **Tipografía:** Onest (texto) y Bricolage Grotesque (títulos y cifras).
- **Formas:** esquinas tipo "hoja" (tarjetas con radios 26/26/26/8), campos 18/18/18/5, botones y etiquetas en píldora (999).

---

## 4. Documentos que ya existen

| Documento | Para qué sirve | Link |
|---|---|---|
| SAVIA · Guía de los mockups | Explica las pantallas a la clienta, agrupadas por web/app y secciones, con capturas y los dos links interactivos | https://claude.ai/artifact/7rMGMGgpt1rmMqT984WBH9 |
| SAVIA · Pendientes por parte del cliente | Lo que falta que defina la clienta | https://claude.ai/artifact/FsrjEmqUNh3HVSLB2kD43B |
| SAVIA · Ficha de contexto y decisiones | Decisiones D1–D10, frentes y responsables (casi todo "Pendiente"/"Por asignar") | https://claude.ai/artifact/Q6db1MGFoxSEKS7YzKFEy7 |
| SAVIA · Panorama del proyecto y recomendaciones | Análisis del proyecto y recomendaciones | https://claude.ai/artifact/8kvbjdaeivLbLUhSGJxLPS |
| SAVIA – Banco de pruebas de diseño | Página web con pruebas de estética | https://claude.ai/artifact/S92zbVT55DepQDPUbmGuop |
| SAVIA_matriz_requerimientos.xlsx | Requerimientos, brechas, preguntas y reparto | (planilla creada en una conversación anterior) |

La Guía también se exportó a Word y PDF (A4, texto negro, sin encabezados ni pies, links en azul). Si se vuelve a exportar, ojo: el exportador de Word de la herramienta pierde algunas capturas; se resolvió parcheando el .docx con las imágenes originales.

---

## 5. Estado del diseño frente a la estructura de la clienta

**Diseñadas: 16 de los 27 submódulos de consulta.** Web (33 pantallas) y app (11 pantallas).

**Faltan (11 submódulos de consulta):** 2.3 Bioimpedancia, 2.4 Signos físicos, 2.5 Pruebas físicas, 3.1 Antecedentes dietéticos, 4.4 Cambio de hábitos, 4.5 Educación nutricional, 5.1 Cuestionario de seguimiento, 5.2 Cumplimiento de actividad física, 5.4 Galería de fotos, 5.5 Seguimiento de educación nutricional, 5.7 Coaching nutricional.

**Faltan otros catálogos y bases de datos:** suplementos, medicamentos, exámenes clínicos y ejercicios físicos (Base de datos); tiempos de comida y prescripciones de actividad física (Catálogos); Pagos (sin definir por la clienta).

**Limitaciones conocidas del prototipo:** los datos son ficticios; web y app no están conectadas entre sí; la consulta es la misma para todos los pacientes; se desarrollan solo pantallas, sin lógica real.

---

## 6. Qué dijo la clienta en el documento COMENTARIOS (23 de noviembre de 2026)

Ordenado como aparece en su documento. Marcado con **[estructura]** lo que remite al documento «Estructura del Software».

### Sección 1 · Pacientes
1. Menú principal de arriba: mejorar el diseño para que resalte más en todas las pantallas.
2. Un paciente puede tener más de una etiqueta.
3. Etiquetas de paciente: Control de peso, Paciente clínico, Paciente sano, Paciente fitness, Paciente online. Cada nutricionista puede crear etiquetas nuevas.
4. "Requiere seguimiento": preguntó cómo se determina. Propone usar la última fecha de atención, con monitoreo a los 15 días (virtual) y reevaluación a los 30 días (presencial).
5. Listado de pacientes: resaltar más el % de cumplimiento, la edad, las etiquetas y la fecha de la última consulta.
6. Pantalla "Nuevo paciente": el área lateral no tiene mucho sentido.
7. Agenda de citas: OK, pero acompañar el nombre del paciente con su edad (lo marca como importante).

### Sección 2 · Consulta nutricional
**Resumen de la consulta** (buen aporte, pero considerar estos datos):
- Encabezado: peso actual (68.4 kg), cumplimiento (72 %), número de consultas (12).
- Datos clínicos (resaltado en amarillo en su documento): presión arterial, glucosa capilar, diagnóstico actual (todos), medicamentos, suplementos, actividad física.
- Antropometría: peso, talla, IMC, cintura, % de grasa.
- Intervención: fase (déficit 20 %, superávit 10 % o balance calórico) y energía (calorías del plan).
- Actividad reciente: OK.

**Módulo 1 · Evaluación e historia clínica**
- Signos clínicos: OK.
- Historia clínica: respetar el orden. Campos: motivo de la consulta (detallado, texto largo); cirugías previas (barra con autocompletado de cirugías comunes; si no aparece, se escribe y se agrega con botón "agregar"); antecedentes personales (texto largo); antecedentes familiares (barra de búsqueda para agregar uno a uno y un desplegable con el familiar: madre, padre, hermano/a, tío/a, primo/a, abuelo/a); condición de salud actual (barra con autocompletado, botón "agregar", y año de diagnóstico de cada enfermedad; debe incluir "Aparentemente sano/a", "Gastritis activa sin Helicobacter pylori" y "Gastritis activa con Helicobacter pylori").
- No incluir todavía "alergias alimentarias" en esta sección.
- Medicamentos y suplementos: OK.
- Exámenes clínicos: OK, con gráficas de evolución (puntos y líneas, con valor y fecha al pasar el cursor); preguntó si se podrá agregar o quitar tipos de examen y editar los valores de referencia por paciente; ampliar la lista estándar con los exámenes de laboratorio más usados.
- Estilo de vida: nivel educativo (desplegable: no tiene, primaria, secundaria, técnico, universitario, posgrado), ocupación, hobbies; nivel de actividad física "estándar" o "específica" (mostrar número del factor y descripción: sedentario, muy poco activo, poco activo, moderadamente activo, activo, muy activo; la específica es diaria, con tipo y horas/día por METs, la unidad que mide el gasto de energía de cada ejercicio); estrés promedio (1–10), horas de sueño promedio, nivel de motivación (1–10), cada uno con comentarios; alcohol, tabaco y drogas (tipo, cantidad, frecuencia).
- No considerar todavía las comidas ni quién cocina (pertenece a otra sección).

### Sección 3 · Módulos 2 y 3
**Módulo 2 · Evaluación física y antropométrica**
- Mediciones básicas e índices **[estructura]**: talla, peso actual, usual, mínimo, máximo, inicial (automático desde la 1.ª consulta), circunferencias de cintura, cadera y muñeca, diámetro humeral. Cálculos en un desplegable para no ocupar espacio: IMC, diferencia con peso usual, variación de peso (actual − inicial), amplitud (máximo − mínimo), riesgo cardiometabólico (cintura, cintura/talla, cintura/cadera), complexión (muñeca y diámetro humeral), % de grasa estimado (RFM, índice antropométrico y promedio), peso ideal por varios métodos (percentiles de Frisancho, % de grasa ideal, IMC…) pudiendo elegir cuál usar.
- Composición antropométrica **[estructura]**: primero se elige qué se quiere medir (masa grasa por 4 o 7 pliegues, masa muscular, ósea, residual, agua corporal, circunferencia muscular del brazo y/o somatotipo) y el sistema resalta solo las medidas necesarias, en 3 grupos: **perímetros** (cabeza, cuello, brazo relajado y contraído, antebrazo, muñeca, tórax mesoesternal, cintura, umbilical, caderas, muslo, muslo medial, pantorrilla, tobillo), **pliegues** (bicipital, tricipital, subescapular, suprailíaco, abdominal, axilar, muslo frontal, pectoral, supraespinal, pantorrilla medial) y **diámetros** (biestiloideo, femoral, humeral, bimaleolar, biacromial, tórax transverso, tórax A/P, bicrestíleo, bitrocantérico). Al "continuar" se llenan las medidas y se muestran resultados e interpretación (o pantalla dividida: datos a un lado, resultados al otro en simultáneo). Los compartimientos corporales se muestran en % y en kg, con interpretación bajo/promedio/alto. Mejorar la interfaz para que sea más representativa.
- Bioimpedancia, Signos físicos y Pruebas físicas: faltan datos; considerar todo lo del documento de Estructura del Software.

**Módulo 3 · Evaluación dietética**
- Antecedentes dietéticos: faltan datos **[estructura]**.
- Recordatorio de 24 horas: OK, pero mostrar cómo se agregan comidas y alimentos; calorías, proteínas, carbohidratos y grasas en gramos y en porcentaje.
- Frecuencia de consumo: cambiar el orden a Diario, Casi diario (3 a 6 v/sem), Semanal (1 a 2 v/sem), Mensual (1 a 3 v/mes), Nunca (casi nunca). Desglosar: Cereales y tubérculos → Cereales / Tubérculos; Lácteos y huevos → Lácteos / Huevos; Frutas → Fruta deshidratada / Frutos secos; Carnes rojas y vísceras → Pollo y aves / Pescado; Enlatados y embutidos → Frituras / Comida rápida; Dulces → Azúcar / Edulcorantes. Sin desglose: Verduras y hortalizas, Menestras, Bebidas procesadas.
- Si es posible, calificar "adecuado" o "inadecuado" los 9 grupos principales, pero **no** los subgrupos desglosados.
- Los 9 grupos principales sirven **solo** para calcular el **Índice de Alimentación Saludable (IAS)** con un cuadro de puntajes (adjuntó la tabla: criterios de puntuación máxima 10, 7.5, 5, 2.5 y 0 según la frecuencia de consumo; los grupos 1–4 son de consumo diario, 5–6 semanal, 7–9 ocasional; un punto 10 de variedad: 2 puntos por cada recomendación diaria cumplida y 1 por cada semanal). Calidad de la dieta: mala/poco saludable ≤ 50 puntos; regular/necesita cambios 51–79; buena/saludable ≥ 80.
- Requerimientos nutricionales e hídricos: mejor ubicarlos en "Intervención nutricional".

### Sección 4 · Intervención nutricional
- Diagnóstico PES: OK.
- Requerimientos nutricionales e hídricos: mejorar la interfaz; usar todos los datos de la Estructura del Software; los macronutrientes también se deben poder calcular por gramo por kg de peso adecuado.
- Plan de alimentación (dieta): mejorar la interfaz; se agrega por alimentos y por **recetas**.
- Plan de alimentación rápido, Cambio de hábitos, Educación nutricional, Prescripción de actividad física: los nombra sin comentarios.

### Comentarios generales
- Falta un cuadro de texto libre por paciente, que se mantenga y sea editable en todos los módulos de la consulta.
- Preguntó cómo se guardan los datos en general.
- Quiere un cronómetro que arranque al iniciar la consulta y se vea siempre hasta terminarla, para medir su duración.
- Pidió explicar cómo se guarda el historial: si cada consulta pisa a la anterior (última edición) o se guarda con fecha y número de consulta.
- Íconos representativos en cada módulo, submódulo y sección del menú principal, para que el menú secundario lateral pueda mostrar solo íconos y desplegarse al pasar el mouse.
- **Importante, grupos etarios** (cada uno puede llevar datos distintos): bebé menor 0–11 meses; bebé mayor 1 año–2 años 11 meses; infante 3 años–4 años 9 meses; niño 5–11 años 11 meses; adolescente 12–17 años 11 meses; adulto 18–59 años 11 meses; gestante (mujer); mujer que da de lactar (mujer); adulto mayor 60 años a más. Todos para hombre y mujer salvo gestante y lactancia.

### Comentarios ordenados por importancia (26 de noviembre de 2026)

Fuente: `COMENTARIOS 1°.docx` (en esta carpeta). La clienta solo marca como importantes los grupos etarios y la edad en la agenda, y resalta en amarillo «presión arterial, glucosa capilar». **El resto del orden es criterio del asistente**, según cuánto afecta al diseño de los datos y cuánto trabajo habría que rehacer.

**Prioridad 1 · Afectan la base de datos y la arquitectura (resolver antes de planear)**
1. Grupos etarios (marcado «IMPORTANTE»): cada uno puede pedir datos distintos.
2. Historial de consultas: si los datos se sobrescriben o se guardan con fecha y número de consulta.
3. Guardado de datos: pregunta cómo se hace en general.
4. Exámenes clínicos configurables: agregar o quitar tipos y editar valores de referencia por paciente.
5. Notas libres por paciente, editables desde todos los módulos.

**Prioridad 2 · Destacados por ella**

6. Agenda: edad junto al nombre («importante»).
7. Resumen de consulta: presión arterial y glucosa capilar (en amarillo), más diagnósticos, medicamentos, suplementos, actividad física, antropometría y fase y calorías del plan.

**Prioridad 3 · Funciones y datos que faltan**

8. Submódulos con «faltan datos»: bioimpedancia, signos físicos, pruebas físicas y antecedentes dietéticos.
9. Composición antropométrica: elegir qué medir, resaltar las medidas necesarias y mostrar resultados e interpretación.
10. Mediciones e índices: todos los datos y cálculos, eligiendo el método de peso ideal.
11. Frecuencia de consumo e IAS: nuevo orden, subgrupos y puntuación.
12. Requerimientos: moverlos a Intervención y calcular macros también en g/kg de peso adecuado.
13. Plan de alimentación: agregar por alimentos y por recetas.
14. Historia clínica: nuevo orden, autocompletado, parentesco y año de diagnóstico, sin alergias por ahora.
15. Estilo de vida: educación, ocupación, actividad física con factor o METs, estrés, sueño, consumo de sustancias y motivación.
16. Recordatorio de 24 h: mostrar cómo se agregan alimentos, con macros en g y %.
17. Exámenes: gráficas de evolución y lista ampliada.
18. Cronómetro visible durante toda la consulta.

**Prioridad 4 · Reglas de pacientes**

19. Etiquetas: varias por paciente, cinco predefinidas y otras creadas por la nutricionista.
20. Requiere seguimiento: según la última atención, con control virtual a los 15 días y reevaluación presencial a los 30.

**Prioridad 5 · Interfaz**

21. Menú superior más visible.
22. Íconos y menú lateral que se despliega al pasar el cursor.
23. Listado: resaltar cumplimiento, edad, etiquetas y última consulta.
24. Mejorar las pantallas de composición antropométrica, requerimientos y plan de alimentación.
25. Revisar el área lateral de «Nuevo paciente».

**Sin cambios:** signos clínicos, medicamentos y suplementos, PES y actividad reciente.

**Por preguntarle a la clienta**
- «Infante» llega hasta 4 años 9 meses y «Niño» empieza en 5: nadie cubre de 4 años 10 meses a 4 años 11 meses.
- Los rangos del IAS son ≤50, 51–79 y ≥80, pero hay puntajes de 2,5 en 2,5: un 50,5 o un 79,5 quedaría sin categoría.
- Plan rápido, cambio de hábitos, educación y actividad física aparecen solo con el título: ¿están bien o falta escribirlos?

---

## 7. Siguientes pasos probables (no empezados)

1. **Responder a la clienta**: decidir qué comentarios se aplican a los mockups ahora y cuáles pasan a la lista de pendientes. Sugerido: separar "ya cubierto en los mockups", "cambio de diseño" y "falta definir".
2. **Cambios de diseño con mayor impacto**, en pantallas que ya existen: menú principal con más presencia; etiquetas múltiples por paciente; edad en el listado y en la agenda; resumen de la consulta con los datos nuevos; historia clínica con campos de autocompletado; exámenes con gráficas; estilo de vida con los campos nuevos; composición antropométrica con selección previa y vista dividida; frecuencia de consumo con nuevo orden y subgrupos; mover Requerimientos a Intervención; plan de alimentación por alimentos y recetas; menú lateral de solo íconos; cronómetro de la consulta.
3. **Pantallas nuevas** de los 11 submódulos que faltan, empezando por los que la clienta mencionó (bioimpedancia, signos físicos, pruebas físicas, antecedentes dietéticos) y por el cálculo del IAS.
4. **Grupos etarios:** decidir cómo cambia cada pantalla por edad y definir la tabla de datos por grupo (requiere más información de la clienta).
5. **Contestar sus preguntas de diseño y datos:** cómo se guardan los datos y el historial (versionado por consulta con fecha y número), si los exámenes clínicos son configurables, cómo se determina "requiere seguimiento".
6. **Actualizar la Guía de los mockups** y los prototipos cuando cambien las pantallas (hay que regenerar las capturas y los vínculos).
7. Decisiones D1–D10 de la ficha de contexto siguen "Pendiente": alcance de la v1, modelo de producto, módulos extra, menú y flujo, stack y nube, datos personales, fuentes de alimentos y curador, dietas automáticas e IA, reparto por frentes, preguntas a la clienta.

## 8. Glosario rápido
- **Mockup:** dibujo de cómo se verá una pantalla. **Prototipo interactivo:** mockups enlazados para poder hacer clic.
- **PES:** formato de diagnóstico nutricional: problema, etiología (causa), signos y síntomas.
- **R24h:** recordatorio de alimentación de 24 horas.
- **IAS:** Índice de Alimentación Saludable (puntaje de calidad de la dieta).
- **IMC:** índice de masa corporal. **RFM:** estimación del % de grasa a partir de talla y cintura.
- **METs:** unidad de gasto de energía de una actividad.
- **RLS:** seguridad a nivel de fila en PostgreSQL, usada para aislar datos por nutricionista. **RPO/RTO:** pérdida máxima de datos aceptada y tiempo máximo para recuperar el servicio.
- **Equivalentes:** porciones de alimentos de un mismo grupo que aportan nutrientes similares. **Adecuación:** porcentaje del requerimiento que cubre la dieta.
