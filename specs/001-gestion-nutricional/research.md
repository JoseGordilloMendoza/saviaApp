# Research: SAVIA, plataforma de gestión nutricional

**Fecha**: 2026-12-04 | **Plan**: [plan.md](plan.md)

Cada decisión indica qué se eligió, por qué y qué otras opciones se descartaron. Las
condiciones de los planes Free de Render y Supabase deben verificarse al crear las cuentas,
porque pueden cambiar.

## R-01. Organización del repositorio

- **Decisión**: un repositorio con `backend/`, `web/` y `mobile/`.
- **Razón**: el equipo comparte especificación, contratos y tareas; un solo lugar simplifica
  revisar cambios que cruzan la API y sus clientes.
- **Alternativas**: tres repositorios (más coordinación para dos semanas).

## R-02. Quién gestiona usuarios y sesiones

- **Decisión**: Django gestiona usuarios, contraseñas y roles; entrega tokens con
  djangorestframework-simplejwt (acceso de 15 minutos y renovación de 7 días). Roles:
  `administrador`, `nutricionista`, `paciente` y `tutor`.
- **Razón**: la constitución exige que los permisos se verifiquen en el servidor; con un único
  responsable de identidad no hay dos fuentes que sincronizar.
- **Alternativas**: Supabase Auth (obliga a sincronizar usuarios con Django y abre una segunda
  vía de acceso a los datos); sesiones con cookies (más incómodas para la app móvil).

## R-03. Uso de Supabase

- **Decisión**: Supabase solo como PostgreSQL y Storage. Django se conecta con su cadena de
  conexión; ni el portal ni la app reciben claves de Supabase. Se activa RLS (seguridad a
  nivel de fila) sin políticas en todas las tablas del esquema público, para que la API de
  datos de Supabase no exponga nada; Django, como dueño de las tablas, no se ve afectado.
- **Razón**: evita que alguien lea datos saltándose los permisos de Django (constitución I).
- **Alternativas**: dejar la API de datos de Supabase abierta (riesgo de fuga); usar un
  esquema no expuesto (válido, pero RLS sin políticas es más fácil de verificar).
- **Verificación**: prueba manual en el quickstart: la clave pública de Supabase no devuelve
  filas.

## R-04. Aislamiento por nutricionista

- **Decisión**: esquema compartido; cada tabla privada tiene `nutricionista_id`. Una clase base
  de vistas obtiene la nutricionista del usuario y filtra todas las consultas; los objetos se
  buscan siempre dentro de ese filtro, de modo que un recurso ajeno responde 404 (no revela
  que existe). Los pacientes y tutores solo acceden a endpoints `/app/` filtrados por su
  vínculo.
- **Pruebas**: un conjunto parametrizado recorre todos los endpoints privados con dos
  nutricionistas, dos pacientes y un tutor, y exige 404 o 403 en accesos cruzados (constitución
  I, SC-002).
- **Alternativas**: un esquema por nutricionista (complejo de migrar); solo RLS de PostgreSQL
  (exige conexión con el usuario final, incompatible con R-02).

## R-05. Historial por consulta y trazabilidad

- **Decisión**: `Consulta` con número correlativo por paciente. Los datos de los módulos 1 a 4
  cuelgan de la consulta. Al crear una consulta, la historia clínica, el estilo de vida, los
  antecedentes dietéticos y los medicamentos se copian de la última consulta como punto de
  partida; editarlos no cambia las anteriores. Los modelos clínicos y nutricionales usan
  django-simple-history (autor, fecha y valores anteriores).
- **Razón**: la clienta lo confirmó (FR-050) y la constitución V lo exige.
- **Alternativas**: un único expediente sobrescrito (rechazado por la clienta); tabla de
  auditoría propia (más trabajo que simple-history).

## R-06. Guardado automático y ediciones simultáneas

- **Decisión**: el portal envía cambios parciales (`PATCH`) unos 2 segundos después de que la
  nutricionista deja de escribir, y antes en cada cambio de pantalla. Mientras tanto guarda un
  borrador en el almacenamiento del navegador; si se corta la luz, al volver lo detecta y lo
  envía. Cada registro tiene un campo `version`: si llega un cambio con versión vieja, la API
  responde 409 y el portal muestra ambas versiones para elegir. Un indicador muestra
  "Guardando…", "Guardado" o "Sin conexión".
- **Razón**: cumple FR-056 (como máximo, se pierden los últimos segundos) sin infraestructura
  extra y evita pérdidas silenciosas.
- **Alternativas**: botón "guardar" (rechazado por la clienta); sincronización en tiempo real
  (demasiado para el plazo).

## R-07. Módulos descriptivos frente a datos calculables

- **Decisión**: los datos que alimentan cálculos, gráficos o el resumen se guardan en columnas
  (signos vitales, mediciones básicas, resultados de exámenes, macros, recordatorio de 24 h).
  Los cuestionarios descriptivos (estilo de vida, antecedentes dietéticos, respuestas de
  frecuencia de consumo) se guardan como JSON validado por la API con un esquema por versión.
- **Razón**: estos formularios cambian con cada comentario de la clienta; el JSON con esquema
  evita migraciones constantes y conserva validación.
- **Alternativas**: todo en columnas (lento de ajustar); JSON sin validar (pierde calidad).

## R-08. Cálculos y fórmulas

- **Decisión**: funciones puras en `backend/nutricion/calculos/`, una por fórmula, con la fuente
  en su documentación y pruebas con casos conocidos y valores límite. La API devuelve
  resultados ya calculados; el portal no calcula nada clínico. Los resultados que dependen de
  datos faltantes devuelven "no disponible" con el dato que falta.
- **Qué se implementa ya**: IMC, diferencia con peso usual, variación, amplitud,
  cintura/talla, cintura/cadera, edad y grupo etario, sumas de nutrientes, porcentaje de
  energía por macronutriente, adecuación y semáforo de cinco colores (límites ya definidos), peso crudo, cocido y medida casera cuando hay datos, suma de horas de
  actividad.
- **Bloqueado hasta respuesta de la clienta**: clasificaciones y puntos de corte (P-03),
  porcentaje de grasa y su escala (P-17), peso ideal por método, factores de actividad por
  sexo y METs (P-03), IAS (P-02, el redondeo ya está definido), valores de rendimiento y corrección (P-08; las fórmulas ya están en FR-040).
- **Razón**: constitución III (no suponer fórmulas).

## R-09. Base de alimentos

- **Decisión**: un comando de administración importa un CSV con la Tabla Peruana de Alimentos
  2025 del MINSA (uso libre), a partir del Excel que entrega la clienta, junto con el porcentaje
  de rendimiento y el factor de corrección de la tabla de dosificación. Los valores ausentes quedan nulos y se muestran "no disponible" (FR-054). Mientras
  no llegue la tabla, se usa un archivo pequeño de alimentos ficticios para desarrollo.
- **Alternativas**: carga manual (lenta); usar una API externa (fuera del stack aprobado).

## R-10. Plan de alimentación y publicación

- **Decisión**: el plan pertenece a una consulta y está en borrador o publicado. Cada ítem
  guarda una copia de la cantidad y de los nutrientes del alimento o de la receta al agregarse.
  Al publicar se congelan el plan y los límites del semáforo; para cambiarlo se crea una nueva
  versión del plan. La adecuación se calcula solo si hay requerimientos ingresados a mano
  (FR-049, P-18). La app solo ve planes publicados.
- **Razón**: RN-11 (editar recetas no altera dietas asignadas) y FR-037.

## R-11. Lista de compras

- **Decisión**: la API expresa la lista en peso bruto: pasa de cocido a crudo con el factor de
  corrección y de peso neto a bruto con el porcentaje de rendimiento de cada alimento. Si un alimento no tiene factor, se muestra la cantidad del plan marcada como
  "sin factor de conversión", sin inventarlo.
- **Razón**: FR-040 y constitución III.

## R-12. Archivos

- **Decisión**: bucket privado en Supabase Storage. La API recibe los archivos, valida tipo y
  tamaño (imágenes y PDF, máximo 10 MB) y entrega URLs firmadas de corta duración.
- **Alternativas**: bucket público (expone fotos y exámenes).

## R-13. Notas con formato

- **Decisión**: el portal usa TipTap con negrita, cursiva, listas y títulos; guarda HTML que la
  API limpia con nh3 para permitir solo esas etiquetas.
- **Razón**: la clienta pidió un área amplia con formato; limpiar en el servidor evita inyectar
  código.
- **Alternativas**: Markdown (menos intuitivo para la clienta).

## R-14. PDF de la dieta

- **Decisión**: vista de impresión del portal con hoja de estilos para A4; la nutricionista usa
  "Imprimir → Guardar como PDF".
- **Razón**: cero dependencias de servidor y se termina en el plazo.
- **Alternativas**: generar el PDF en la API con WeasyPrint (más dependencias en Render).

## R-15. Recuperación de contraseña

- **Decisión**: flujo de recuperación de Django con un enlace de un solo uso enviado por correo.
  En desarrollo, el correo se muestra en la consola. Para producción se necesita un servicio
  SMTP gratuito (por elegir por el equipo); no es una tecnología principal, pero el equipo debe
  aprobarlo. Mientras tanto, la nutricionista puede generar una contraseña temporal para su
  paciente o tutor, y el administrador para una nutricionista.

## R-16. Administrador

- **Decisión**: el administrador usa el panel de administración de Django, donde solo se
  registran usuarios y perfiles de nutricionista. Ningún modelo de pacientes se registra allí,
  y la API rechaza al rol administrador en endpoints de pacientes (FR-051).

## R-17. Pantallas solo de estructura

- **Decisión**: composición corporal, bioimpedancia, signos físicos, pruebas físicas y
  requerimientos (cálculo) se muestran navegables, con sus campos deshabilitados y la etiqueta
  "En desarrollo"; no guardan datos. El listado está en [contracts/pantallas.md](contracts/pantallas.md).
- **Razón**: pedido de la clienta: mostrar la estructura completa sin dedicar el plazo a
  fórmulas complejas.

## R-18. Pruebas

- **Decisión**: pytest-django para la API (aislamiento, cálculos, historial, permisos de
  publicación); Vitest para guardado automático y formularios del portal; flutter_test para
  sesión y pantallas de la app. Datos de prueba solo ficticios, creados con factory_boy.

## R-19. Fechas, unidades e idioma

- **Decisión**: zona horaria America/Lima; fechas en formato dd/mm/aaaa; decimales con coma en
  pantalla y punto en la API; talla en cm con un decimal; peso en kg con un decimal; energía en
  kcal.

## R-20. Inicio del portal

- **Decisión**: reutilizar el listado autenticado de citas con `desde` y `hasta` iguales a la fecha
  actual en Lima. Recorrer las páginas de resultados y mostrar hora y paciente en orden de inicio.
- **Razón**: la agenda ya filtra por espacio y fecha en el servidor. La vista puede usar la sesión
  y los componentes del portal sin añadir datos ni permisos nuevos.
- **Alternativas**: crear un endpoint de resumen específico añadiría otra ruta y pruebas de permisos
  para los mismos datos. Se podrá evaluar si el volumen o el rendimiento lo requieren.
