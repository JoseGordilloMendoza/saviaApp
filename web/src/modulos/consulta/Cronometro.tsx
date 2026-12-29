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
    <div className="flex items-center gap-3 rounded-tarjeta bg-bosque p-3 text-white">
      <Reloj segundos={segundos} />
      <div className="min-w-0">
        <p className="text-xs text-white/70">Inicio {formatearHora(inicio)}</p>
        <p
          className="font-heading text-3xl font-semibold tabular-nums"
          aria-label={terminada ? 'Duración de la consulta' : 'Tiempo transcurrido'}
        >
          {formatearDuracion(segundos)}
        </p>
        <p className="text-xs text-white/70">{terminada ? 'Consulta terminada' : 'En curso'}</p>
      </div>
    </div>
  )
}

const MARCAS = Array.from({ length: 12 }, (_, i) => i * 30)

/** Esfera de cronómetro: el aro y la aguja corta marcan los minutos; la larga, los segundos. */
function Reloj({ segundos }: { segundos: number }) {
  const enteros = Math.max(0, Math.floor(segundos))
  const minutos = (enteros % 3600) / 3600
  const girar = (grados: number) => `rotate(${grados} 50 55)`
  return (
    <svg viewBox="0 0 100 100" className="size-24 shrink-0" aria-hidden>
      {/* Corona y pulsador */}
      <rect x="43" y="1" width="14" height="8" rx="2" className="fill-aji" />
      <rect x="47" y="8" width="6" height="6" className="fill-aji" />
      <rect
        x="77"
        y="14"
        width="10"
        height="7"
        rx="2"
        transform="rotate(45 82 17)"
        className="fill-aji"
      />
      <circle cx="50" cy="55" r="43" className="fill-white" />
      <circle cx="50" cy="55" r="40" fill="none" strokeWidth="5" className="stroke-salvia" />
      <circle
        cx="50"
        cy="55"
        r="40"
        fill="none"
        strokeWidth="5"
        pathLength="100"
        strokeDasharray={`${minutos * 100} 100`}
        transform={girar(-90)}
        className="stroke-aji"
      />
      {MARCAS.map((g) => (
        <line
          key={g}
          x1="50"
          y1="20"
          x2="50"
          y2={g % 90 === 0 ? 27 : 24}
          strokeWidth={g % 90 === 0 ? 3 : 1.5}
          transform={girar(g)}
          className="stroke-bosque"
        />
      ))}
      <line
        x1="50"
        y1="55"
        x2="50"
        y2="34"
        strokeWidth="5"
        strokeLinecap="round"
        transform={girar(minutos * 360)}
        className="stroke-bosque"
      />
      <line
        x1="50"
        y1="63"
        x2="50"
        y2="24"
        strokeWidth="2"
        strokeLinecap="round"
        transform={girar((enteros % 60) * 6)}
        className="stroke-error"
      />
      <circle cx="50" cy="55" r="4" className="fill-bosque" />
    </svg>
  )
}
