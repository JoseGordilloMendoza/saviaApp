# Datos de la base común de alimentos

## Fuentes (hay que citarlas)

- **TPCA 2023** — *Tablas peruanas de composición de alimentos*, Ministerio de Salud / Instituto
  Nacional de Salud (INS), Centro Nacional de Alimentación, Nutrición y Vida Saludable (CENAN),
  11.ª edición digital. Valores por 100 g de porción comestible. La reproducción está autorizada
  citando la fuente.
- **TAFERA 2016** — *Tablas Auxiliares para la Formulación y Evaluación de Regímenes
  Alimentarios*, INS / Centro Nacional de Alimentación y Nutrición, 2016 (autores: César Hugo
  Domínguez Curi y Denys Alan Avilés Arias). Misma condición: citar la fuente.

En la aplicación, cada alimento guarda su fuente en el campo `fuente` («TPCA 2023 (INS/CENAN,
11.ª ed.)»). Los PDF originales no se suben (`datos-fuente/` está en `.gitignore`).

## Archivos

| Archivo | Qué es | Cómo se carga |
|---|---|---|
| `tpca_2023_alimentos.csv` | 1 125 alimentos de TPCA | `python manage.py importar_alimentos nutricion/alimentos/datos/tpca_2023_alimentos.csv --fuente "TPCA 2023 (INS/CENAN, 11.ª ed.)"` |
| `tafera_2016_medidas.csv` | 150 medidas caseras verificadas (40 alimentos, 76 medidas) | `python manage.py importar_medidas` (después de importar los alimentos) |
| `revision/tafera_2016_medidas_por_revisar.csv` | Medidas de TAFERA que **no** se cargaron y por qué | solo lectura: lo revisa una persona |
| `revision/tafera_2016_factores_coccion.csv` | Los 228 factores de cocción de TAFERA (tabla II) y cuáles se cargaron | solo lectura |
| `construir_datos_reales.py` | Genera todo lo anterior desde `datos-fuente/extraido/` | `python construir_datos_reales.py` |
| `alimentos_demo.csv` | Alimentos ficticios solo para desarrollo | `python manage.py importar_alimentos` |

Ambos comandos son idempotentes: se pueden repetir sin duplicar.

## Criterios (para que nadie los descubra por accidente)

- **Nunca se inventa un número.** «•» (sin dato) en la fuente queda vacío = «no disponible»; no se
  guarda como cero. Los nutrientes que no tienen columna propia (agua, minerales, vitaminas,
  kJ, carbohidratos totales y disponibles) van a `otros_nutrientes` como `{valor, unidad}`.
- **Carbohidratos.** `carbohidratos_g` es el valor de «carbohidratos disponibles» si la fuente lo
  trae. Si solo trae los **totales** (485 alimentos), se usan esos y se marca
  `carbohidratos_aproximados`; la interfaz muestra «(aprox.)». Los dos valores originales se
  guardan siempre en `otros_nutrientes`. 36 alimentos no traen ninguno: quedan en «No disponible».
- **Estado crudo/cocido.** TPCA no trae el campo: se decide por el nombre (cocido, sancochado,
  hervido, frito, asado, horneado, guisado, saltado, al vapor...). Todo lo demás queda «crudo»,
  que aquí significa «sin cocción indicada en el nombre» (incluye pan, galletas, lácteos...).
  Pendiente de confirmar con la clienta.
- **Cocido ↔ crudo.** Solo se vincula (`crudo_equivalente`) si al quitar la palabra de cocción
  queda exactamente el nombre de otro alimento del mismo grupo: 10 vínculos.
- **Factor de corrección** (peso cocido = peso crudo × factor). TAFERA da el factor inverso
  (cocido → crudo), así que se guarda `1 / factor_TAFERA` con 3 decimales. Solo se carga el de
  «sancochado» cuando el nombre coincide exacto con un único alimento crudo de TPCA y no es un
  dato de las tablas de 1985: 10 factores. El resto está en `revision/`.
- **Medidas caseras.** Un alimento de TAFERA se une a uno de TPCA solo si el nombre es muy parecido
  (≥ 0,85) **y** la composición coincide (energía ±8 %, proteínas ±15 %, grasas ±20 %), sin
  empates. Además, cada fila se comprueba por separado: su energía debe corresponder a sus gramos
  según TPCA (en TAFERA un mismo nombre a veces mezcla productos, como leche fresca y en polvo).
  Si algo falla, la fila va a `revision/` con el motivo; los gramos de una medida dudosa no se
  cargan.

## Pendiente de confirmar con la clienta

1. ¿Usa carbohidratos disponibles o totales? (hoy: disponibles si existen; si no, totales con aviso).
2. Estado crudo/cocido de los alimentos procesados (pan, galletas, lácteos, bebidas).
3. Revisar `revision/tafera_2016_medidas_por_revisar.csv`: 377 filas tienen una coincidencia
   sugerida que una persona debe aceptar o corregir; 465 no tienen alimento equivalente en TPCA.
4. Faltan por extraer: los alimentos preparados de TPCA (grupo S) y la tabla III de TAFERA.
