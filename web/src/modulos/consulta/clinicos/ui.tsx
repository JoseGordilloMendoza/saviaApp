import {
  useId,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { cn } from '@/lib/utils'

const CAMPO =
  'rounded-campo border border-linea bg-white px-3 text-sm text-tinta outline-none focus-visible:border-verde focus-visible:ring-3 focus-visible:ring-verde/30'

export function Selector({
  etiqueta,
  children,
  className,
  ...resto
}: SelectHTMLAttributes<HTMLSelectElement> & { etiqueta: string }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-tinta">
        {etiqueta}
      </label>
      <select id={id} className={cn(CAMPO, 'h-10', className)} {...resto}>
        {children}
      </select>
    </div>
  )
}

export function AreaTexto({
  etiqueta,
  className,
  ...resto
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { etiqueta: string }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-tinta">
        {etiqueta}
      </label>
      <textarea id={id} rows={3} className={cn(CAMPO, 'py-2', className)} {...resto} />
    </div>
  )
}

export function Tarjeta({ titulo, icono, children }: { titulo?: string; icono?: ReactNode; children: ReactNode }) {
  return (
    <div className="rounded-tarjeta border border-linea bg-white p-4">
      {titulo && (
        <h3 className="mb-3 flex items-center gap-2 text-base font-semibold text-bosque">
          {icono && <span aria-hidden className="text-verde">{icono}</span>}
          {titulo}
        </h3>
      )}
      {children}
    </div>
  )
}

/** La API devuelve una lista simple o paginada (`results`); aquí se acepta cualquiera. */
export function filas<T>(datos: T[] | { results: T[] } | undefined): T[] {
  if (!datos) return []
  return Array.isArray(datos) ? datos : datos.results
}
