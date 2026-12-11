/**
 * Estructura PROVISIONAL del cuestionario de frecuencia de consumo (P-02, tarea T132).
 * Cuando la clienta entregue la lista definitiva, solo se cambia este archivo y se sube
 * `VERSION_ESTRUCTURA`: las respuestas ya guardadas conservan sus claves.
 * `ias: true` marca las filas que cuentan para el IAS (la regla vive en el backend).
 */
export const VERSION_ESTRUCTURA = 'provisional-1'

export interface FilaFrecuencia {
  clave: string
  nombre: string
  ias?: boolean
}
export interface GrupoFrecuencia {
  grupo: string
  filas: FilaFrecuencia[]
}

export const ESTRUCTURA: GrupoFrecuencia[] = [
  {
    grupo: 'Lácteos',
    filas: [
      { clave: 'leche', nombre: 'Leche', ias: true },
      { clave: 'yogur', nombre: 'Yogur' },
      { clave: 'queso', nombre: 'Queso' },
    ],
  },
  {
    grupo: 'Carnes y huevos',
    filas: [
      { clave: 'pollo', nombre: 'Pollo' },
      { clave: 'res', nombre: 'Res' },
      { clave: 'pescado', nombre: 'Pescado', ias: true },
      { clave: 'huevo', nombre: 'Huevo' },
    ],
  },
  {
    grupo: 'Frutas y verduras',
    filas: [
      { clave: 'frutas', nombre: 'Frutas', ias: true },
      { clave: 'verduras', nombre: 'Verduras', ias: true },
    ],
  },
  {
    grupo: 'Cereales, tubérculos y menestras',
    filas: [
      { clave: 'cereales', nombre: 'Arroz, pan, fideos' },
      { clave: 'tuberculos', nombre: 'Papa, camote, yuca' },
      { clave: 'menestras', nombre: 'Menestras', ias: true },
    ],
  },
  {
    grupo: 'Otros',
    filas: [
      { clave: 'dulces', nombre: 'Dulces y postres' },
      { clave: 'gaseosas', nombre: 'Bebidas azucaradas' },
      { clave: 'frituras', nombre: 'Frituras y comida rápida' },
    ],
  },
]
