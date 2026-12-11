import { Check, CloudOff, LoaderCircle, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import { textoEstadoGuardado, type EstadoGuardado } from './useGuardadoAutomatico'

/** Indicador común de todas las pantallas: Guardando…, Guardado o Sin conexión. */
export function IndicadorGuardado({
  estado,
  className,
}: {
  estado: EstadoGuardado
  className?: string
}) {
  const Icono =
    estado === 'guardando' || estado === 'pendiente'
      ? LoaderCircle
      : estado === 'sin_conexion'
        ? CloudOff
        : estado === 'error' || estado === 'conflicto'
          ? TriangleAlert
          : Check
  const alerta = estado === 'error' || estado === 'conflicto' || estado === 'sin_conexion'
  return (
    <p
      role="status"
      aria-live="polite"
      className={cn(
        'inline-flex items-center gap-1.5 text-xs',
        alerta ? 'text-aviso' : 'text-secundario',
        className,
      )}
    >
      <Icono
        aria-hidden
        className={cn(
          'size-3.5',
          (estado === 'guardando' || estado === 'pendiente') && 'animate-spin',
        )}
      />
      {textoEstadoGuardado(estado)}
    </p>
  )
}
