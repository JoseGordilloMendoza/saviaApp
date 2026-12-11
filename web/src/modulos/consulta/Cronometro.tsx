import { useEffect, useState } from 'react'
import { formatearDuracion, formatearHora } from '@/componentes/formato'

interface Props {
  inicio: string
  /** Si la consulta ya terminó, la duración fija que guardó la API. */
  duracionSegundos: number | null
}

/** Hora de inicio y tiempo transcurrido de la consulta (FR-013). */
export function Cronometro({ inicio, duracionSegundos }: Props) {
  const [ahora, setAhora] = useState(() => Date.now())
  const terminada = duracionSegundos !== null

  useEffect(() => {
    if (terminada) return
    const id = setInterval(() => setAhora(Date.now()), 1000)
    return () => clearInterval(id)
  }, [terminada])

  const segundos = terminada ? duracionSegundos : (ahora - new Date(inicio).getTime()) / 1000
  return (
    <div className="rounded-tarjeta bg-bosque p-4 text-white">
      <p className="text-xs text-white/70">Inicio {formatearHora(inicio)}</p>
      <p
        className="mt-1 font-heading text-4xl font-semibold tabular-nums"
        aria-label={terminada ? 'Duración de la consulta' : 'Tiempo transcurrido'}
      >
        {formatearDuracion(segundos)}
      </p>
      <p className="mt-1 text-xs text-white/70">{terminada ? 'Consulta terminada' : 'En curso'}</p>
    </div>
  )
}
