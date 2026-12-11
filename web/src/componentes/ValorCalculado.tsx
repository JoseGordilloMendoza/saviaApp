import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { formatearNumero } from './formato'

/** Forma del valor calculado de la API: `{valor, unidad}` o `{valor: null, motivo}` (api.md). */
export interface ValorCalculadoApi {
  valor: number | null
  unidad?: string | null
  motivo?: string | null
}

interface Props {
  dato: ValorCalculadoApi | null | undefined
  decimales?: 0 | 1 | 2
  /** Cómo escribir el valor; por defecto número con coma decimal y la unidad que manda la API. */
  formato?: (valor: number, unidad?: string | null) => ReactNode
  className?: string
}

const MOTIVOS_FALTA: Record<string, string> = {
  falta_peso: 'Falta el peso',
  falta_talla: 'Falta la talla',
  falta_edad: 'Falta la fecha de nacimiento',
  falta_sexo: 'Falta el sexo',
  falta_cintura: 'Falta la cintura',
  falta_cadera: 'Falta la cadera',
}

/** Convierte el motivo de la API en un texto para la persona. */
export function textoMotivo(motivo: string | null | undefined): string {
  if (!motivo || motivo === 'pendiente_definicion') return 'Pendiente de definición'
  if (MOTIVOS_FALTA[motivo]) return MOTIVOS_FALTA[motivo]
  const legible = motivo.replace(/_/g, ' ').trim()
  // «falta talla» → «Falta talla»
  return legible.charAt(0).toUpperCase() + legible.slice(1)
}

/**
 * Muestra un valor calculado. Si la fórmula aún no está definida por la clienta, dice
 * «Pendiente de definición»; si falta un dato del paciente, dice cuál. Nunca inventa un número.
 */
export function ValorCalculado({ dato, decimales = 1, formato, className }: Props) {
  if (!dato || dato.valor === null || dato.valor === undefined) {
    const pendiente = !dato?.motivo || dato.motivo === 'pendiente_definicion'
    return (
      <span
        className={cn(
          'text-sm',
          pendiente ? 'rounded-pildora bg-crema px-2 py-0.5 text-secundario' : 'text-aviso',
          className,
        )}
        data-estado={pendiente ? 'pendiente' : 'falta-dato'}
      >
        {textoMotivo(dato?.motivo)}
      </span>
    )
  }
  return (
    <span className={cn('tabular-nums', className)} data-estado="calculado">
      {formato
        ? formato(dato.valor, dato.unidad)
        : `${formatearNumero(dato.valor, decimales)}${dato.unidad ? ` ${dato.unidad}` : ''}`}
    </span>
  )
}
