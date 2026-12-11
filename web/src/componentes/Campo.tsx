import { forwardRef, useId, type InputHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  etiqueta: string
  error?: string
  ayuda?: string
}

/** Campo de texto con etiqueta y mensaje de error enlazados para lectores de pantalla. */
export const Campo = forwardRef<HTMLInputElement, Props>(function Campo(
  { etiqueta, error, ayuda, className, id, ...resto },
  ref,
) {
  const generado = useId()
  const idCampo = id ?? generado
  const idMensaje = `${idCampo}-mensaje`
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={idCampo} className="text-sm font-medium text-tinta">
        {etiqueta}
      </label>
      <input
        id={idCampo}
        ref={ref}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || ayuda ? idMensaje : undefined}
        className={cn(
          'h-10 rounded-campo border border-linea bg-white px-3 text-sm text-tinta outline-none',
          'placeholder:text-secundario focus-visible:border-verde focus-visible:ring-3 focus-visible:ring-verde/30',
          'disabled:cursor-not-allowed disabled:bg-salvia/50 disabled:text-secundario',
          'aria-invalid:border-error',
          className,
        )}
        {...resto}
      />
      {(error || ayuda) && (
        <p id={idMensaje} className={cn('text-xs', error ? 'text-error' : 'text-secundario')}>
          {error ?? ayuda}
        </p>
      )}
    </div>
  )
})
