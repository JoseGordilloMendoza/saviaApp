/** Utilidades de formato es-PE: dd/mm/aaaa, coma decimal, kg y cm con 1 decimal, kcal enteras. */

const LOCALE = 'es-PE'
const ZONA = 'America/Lima'
// El requisito pide coma decimal, pero el es-PE de Intl (CLDR) usa punto. Para los números se usa
// la convención de coma decimal de es-ES; las fechas sí salen de es-PE (dd/mm/aaaa).
const LOCALE_NUMEROS = 'es-ES'

const numero = (decimales: number) =>
  new Intl.NumberFormat(LOCALE_NUMEROS, {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
    useGrouping: true,
  })

const formatos = { 0: numero(0), 1: numero(1), 2: numero(2) } as const

/** Número con coma decimal. Devuelve "—" si no hay valor. */
export function formatearNumero(
  valor: number | null | undefined,
  decimales: 0 | 1 | 2 = 1,
): string {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return '—'
  return formatos[decimales].format(valor)
}

const factor = new Intl.NumberFormat(LOCALE_NUMEROS, {
  minimumFractionDigits: 1,
  maximumFractionDigits: 3,
})

/** Factor de actividad: 1,2 · 1,55 · 1,375, sin redondearlo. */
export const formatearFactor = (valor: number) => factor.format(valor)

const porciones = new Intl.NumberFormat(LOCALE_NUMEROS, { maximumFractionDigits: 2 })

/** «1 porción», «1,5 porciones»: sin decimales que sobren. */
export const formatearPorciones = (valor: number) =>
  `${porciones.format(valor)} ${valor === 1 ? 'porción' : 'porciones'}`

export const formatearKg = (valor: number | null | undefined) =>
  valor === null || valor === undefined ? '—' : `${formatearNumero(valor, 1)} kg`

export const formatearCm = (valor: number | null | undefined) =>
  valor === null || valor === undefined ? '—' : `${formatearNumero(valor, 1)} cm`

export const formatearKcal = (valor: number | null | undefined) =>
  valor === null || valor === undefined ? '—' : `${formatearNumero(valor, 0)} kcal`

export const formatearPorcentaje = (valor: number | null | undefined, decimales: 0 | 1 = 1) =>
  valor === null || valor === undefined ? '—' : `${formatearNumero(valor, decimales)} %`

function aFecha(valor: string | Date): Date | null {
  if (valor instanceof Date) return Number.isNaN(valor.getTime()) ? null : valor
  // «2026-12-10» (solo fecha) se interpreta como día de Lima, sin desfase por zona horaria.
  const soloFecha = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor)
  const fecha = soloFecha
    ? new Date(Date.UTC(Number(soloFecha[1]), Number(soloFecha[2]) - 1, Number(soloFecha[3]), 12))
    : new Date(valor)
  return Number.isNaN(fecha.getTime()) ? null : fecha
}

/** dd/mm/aaaa en hora de Lima. */
export function formatearFecha(valor: string | Date | null | undefined): string {
  if (!valor) return '—'
  const fecha = aFecha(valor)
  if (!fecha) return '—'
  return new Intl.DateTimeFormat(LOCALE, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: ZONA,
  }).format(fecha)
}

/** hh:mm de 24 horas en hora de Lima. */
export function formatearHora(valor: string | Date | null | undefined): string {
  if (!valor) return '—'
  const fecha = aFecha(valor)
  if (!fecha) return '—'
  return new Intl.DateTimeFormat(LOCALE, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: ZONA,
  }).format(fecha)
}

/** Segundos → "mm:ss", o "h:mm:ss" desde la primera hora. Para el cronómetro de la consulta. */
export function formatearDuracion(segundos: number): string {
  const total = Math.max(0, Math.floor(segundos))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const dos = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${dos(m)}:${dos(s)}` : `${dos(m)}:${dos(s)}`
}

/**
 * Lee un número escrito por la persona: acepta coma o punto decimal.
 * Devuelve `null` si está vacío o no es un número.
 */
export function leerNumero(texto: string): number | null {
  const limpio = texto.trim().replace(/\s/g, '').replace(',', '.')
  if (limpio === '') return null
  const valor = Number(limpio)
  return Number.isFinite(valor) ? valor : null
}
