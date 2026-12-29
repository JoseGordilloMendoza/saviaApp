/**
 * Estructura del cuestionario de frecuencia de consumo (FR-029): en cada grupo, un encabezado de
 * solo texto, los subgrupos sin calificación y, al final, la fila que cuenta para el IAS
 * (`ias: true`; la regla de puntaje vive en el backend). Los grupos sin desglose solo tienen esa
 * fila.
 *
 * Sigue siendo provisional (P-02) hasta que la clienta reenvíe la lista definitiva: entonces solo se
 * cambia este archivo y se sube `VERSION_ESTRUCTURA`. Las respuestas guardadas conservan sus claves.
 */
export const VERSION_ESTRUCTURA = 'provisional-2'

export interface FilaFrecuencia {
  clave: string
  nombre: string
  ias?: boolean
}
export interface GrupoFrecuencia {
  /** Los grupos sin desglose no llevan encabezado: la fila que califica ya los nombra. */
  encabezado?: string
  filas: FilaFrecuencia[]
}

export const ESTRUCTURA: GrupoFrecuencia[] = [
  {
    encabezado: '1. Cereales, tubérculos y derivados',
    filas: [
      { clave: 'cereales', nombre: 'Cereales' },
      { clave: 'tuberculos', nombre: 'Tubérculos' },
      { clave: 'cereales_tuberculos', nombre: 'Cereales y tubérculos', ias: true },
    ],
  },
  {
    encabezado: '2. Lácteos y huevos',
    filas: [
      { clave: 'lacteos', nombre: 'Lácteos' },
      { clave: 'huevo', nombre: 'Huevos' },
      { clave: 'lacteos_huevos', nombre: 'Lácteos y huevos', ias: true },
    ],
  },
  {
    encabezado: '3. Frutas',
    filas: [
      { clave: 'fruta_deshidratada', nombre: 'Fruta deshidratada' },
      { clave: 'frutos_secos', nombre: 'Frutos secos' },
      { clave: 'frutas', nombre: 'Frutas frescas', ias: true },
    ],
  },
  {
    filas: [{ clave: 'verduras', nombre: '4. Verduras y hortalizas', ias: true }],
  },
  {
    encabezado: '5. Carnes en general',
    filas: [
      { clave: 'pollo', nombre: 'Carnes blancas: pollo y aves' },
      { clave: 'pescado', nombre: 'Pescado y mariscos' },
      { clave: 'carnes_rojas_visceras', nombre: 'Carnes rojas y vísceras', ias: true },
    ],
  },
  {
    filas: [{ clave: 'menestras', nombre: '6. Menestras o leguminosas', ias: true }],
  },
  {
    encabezado: '7. Enlatados y embutidos',
    filas: [
      { clave: 'frituras', nombre: 'Frituras' },
      { clave: 'comida_rapida', nombre: 'Comida rápida' },
      { clave: 'enlatados_embutidos', nombre: 'Enlatados y embutidos', ias: true },
    ],
  },
  {
    encabezado: '8. Dulces',
    filas: [
      { clave: 'azucar', nombre: 'Azúcar' },
      { clave: 'edulcorantes', nombre: 'Edulcorantes' },
      { clave: 'dulces', nombre: 'Dulces', ias: true },
    ],
  },
  {
    filas: [{ clave: 'bebidas_procesadas', nombre: '9. Bebidas procesadas', ias: true }],
  },
]
