import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { api } from '@/api/cliente'
import { mensajeDe } from '@/componentes/errores'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { Etiqueta } from './tipos'

export function useEtiquetas() {
  return useQuery({ queryKey: ['etiquetas'], queryFn: () => api.get<Etiqueta[]>('etiquetas/') })
}

/** Etiquetas del paciente como fichas, para el listado y el expediente. */
export function Fichas({ nombres }: { nombres: string[] }) {
  if (nombres.length === 0) return <span className="text-secundario">—</span>
  return (
    <ul className="flex flex-wrap gap-1">
      {nombres.map((n) => (
        <li key={n} className="rounded-pildora bg-salvia px-2 py-0.5 text-xs text-bosque">
          {n}
        </li>
      ))}
    </ul>
  )
}

interface Props {
  valor: string[]
  onChange: (ids: string[]) => void
  deshabilitado?: boolean
}

/** Elige varias etiquetas y permite crear una nueva sin salir del formulario. */
export function SelectorEtiquetas({ valor, onChange, deshabilitado }: Props) {
  const { data: etiquetas = [], isPending } = useEtiquetas()
  const cliente = useQueryClient()
  const [nueva, setNueva] = useState('')
  const [error, setError] = useState<string | null>(null)

  const crear = useMutation({
    mutationFn: (nombre: string) => api.post<Etiqueta>('etiquetas/', { nombre }),
    onSuccess: (creada) => {
      void cliente.invalidateQueries({ queryKey: ['etiquetas'] })
      onChange([...valor, creada.id])
      setNueva('')
      setError(null)
    },
    onError: (e) => setError(mensajeDe(e)),
  })

  function alternar(id: string) {
    onChange(valor.includes(id) ? valor.filter((v) => v !== id) : [...valor, id])
  }

  return (
    <fieldset className="flex flex-col gap-2" disabled={deshabilitado}>
      <legend className="text-sm font-medium text-tinta">Etiquetas</legend>
      {isPending ? (
        <p className="text-sm text-secundario">Cargando etiquetas…</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {etiquetas.map((e) => {
            const activa = valor.includes(e.id)
            return (
              <label
                key={e.id}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-2 rounded-pildora border px-3 py-1 text-sm',
                  'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-verde',
                  activa
                    ? 'border-verde bg-salvia font-medium text-bosque'
                    : 'border-linea bg-white text-tinta',
                  deshabilitado && 'cursor-not-allowed opacity-70',
                )}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={activa}
                  onChange={() => alternar(e.id)}
                />
                {e.nombre}
              </label>
            )
          })}
        </div>
      )}
      {!deshabilitado && (
        <div className="flex items-start gap-2">
          <div className="flex flex-1 flex-col gap-1">
            <input
              aria-label="Nombre de la etiqueta nueva"
              value={nueva}
              onChange={(e) => setNueva(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  if (nueva.trim()) crear.mutate(nueva)
                }
              }}
              placeholder="Nueva etiqueta"
              maxLength={50}
              className="h-9 rounded-campo border border-linea bg-white px-3 text-sm outline-none focus-visible:border-verde focus-visible:ring-3 focus-visible:ring-verde/30"
            />
            {error && (
              <p role="alert" className="text-xs text-error">
                {error}
              </p>
            )}
          </div>
          <Button
            type="button"
            variant="outline"
            disabled={!nueva.trim() || crear.isPending}
            onClick={() => crear.mutate(nueva)}
          >
            <Plus aria-hidden /> Crear etiqueta
          </Button>
        </div>
      )}
    </fieldset>
  )
}
