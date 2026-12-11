import { forwardRef, useId, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

const base =
  'rounded-campo border border-linea bg-white px-3 text-sm text-tinta outline-none focus-visible:border-verde focus-visible:ring-3 focus-visible:ring-verde/30 disabled:cursor-not-allowed disabled:bg-salvia/50 disabled:text-secundario aria-invalid:border-error'

function Mensaje({ id, error, ayuda }: { id: string; error?: string; ayuda?: string }) {
  if (!error && !ayuda) return null
  return (
    <p id={id} className={cn('text-xs', error ? 'text-error' : 'text-secundario')}>
      {error ?? ayuda}
    </p>
  )
}

interface PropsSelector extends SelectHTMLAttributes<HTMLSelectElement> {
  etiqueta: string
  error?: string
  ayuda?: string
}

/** Lista desplegable con etiqueta y mensaje de error enlazados. */
export const Selector = forwardRef<HTMLSelectElement, PropsSelector>(function Selector(
  { etiqueta, error, ayuda, className, id, children, ...resto },
  ref,
) {
  const generado = useId()
  const idCampo = id ?? generado
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={idCampo} className="text-sm font-medium text-tinta">
        {etiqueta}
      </label>
      <select
        id={idCampo}
        ref={ref}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || ayuda ? `${idCampo}-mensaje` : undefined}
        className={cn(base, 'h-10', className)}
        {...resto}
      >
        {children}
      </select>
      <Mensaje id={`${idCampo}-mensaje`} error={error} ayuda={ayuda} />
    </div>
  )
})

interface PropsArea extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  etiqueta: string
  error?: string
  ayuda?: string
}

/** Texto de varias líneas con etiqueta y mensaje de error enlazados. */
export const AreaTexto = forwardRef<HTMLTextAreaElement, PropsArea>(function AreaTexto(
  { etiqueta, error, ayuda, className, id, ...resto },
  ref,
) {
  const generado = useId()
  const idCampo = id ?? generado
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={idCampo} className="text-sm font-medium text-tinta">
        {etiqueta}
      </label>
      <textarea
        id={idCampo}
        ref={ref}
        rows={3}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || ayuda ? `${idCampo}-mensaje` : undefined}
        className={cn(base, 'py-2', className)}
        {...resto}
      />
      <Mensaje id={`${idCampo}-mensaje`} error={error} ayuda={ayuda} />
    </div>
  )
})
