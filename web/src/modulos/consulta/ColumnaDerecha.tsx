import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/cliente'
import { Button } from '@/components/ui/button'
import { mensajeDe } from '@/componentes/errores'
import { guardarTodo } from '@/guardado/useGuardadoAutomatico'
import { Cronometro } from './Cronometro'
import type { Consulta } from './tipos'

/** Columna derecha de toda pantalla de consulta: cronómetro, terminar y notas (FR-013, FR-014). */
export function ColumnaDerecha({ consulta }: { consulta: Consulta }) {
  const cache = useQueryClient()
  const [confirmando, setConfirmando] = useState(false)
  const terminar = useMutation({
    mutationFn: async () => {
      await guardarTodo() // lo que se escribió en los últimos segundos entra antes del cierre
      return api.post<Consulta>(`consultas/${consulta.id}/terminar/`)
    },
    onSuccess: (datos) => {
      cache.setQueryData(['consulta', consulta.id], datos)
      setConfirmando(false)
    },
  })
  const abierta = consulta.estado === 'abierta'

  return (
    <aside
      aria-label="Consulta"
      className="flex w-72 shrink-0 flex-col gap-4 border-l border-linea bg-white p-4"
    >
      <Cronometro inicio={consulta.inicio} duracionSegundos={consulta.duracion_segundos} />

      {abierta &&
        (confirmando ? (
          <div className="flex flex-col gap-2 rounded-campo bg-crema p-3 text-sm">
            <p>¿Terminar la consulta? Se registrará su duración.</p>
            <div className="flex gap-2">
              <Button onClick={() => terminar.mutate()} disabled={terminar.isPending}>
                {terminar.isPending ? 'Terminando…' : 'Sí, terminar'}
              </Button>
              <Button
                variant="outline"
                onClick={() => setConfirmando(false)}
                disabled={terminar.isPending}
              >
                Seguir
              </Button>
            </div>
          </div>
        ) : (
          <Button size="lg" variant="destructive" onClick={() => setConfirmando(true)}>
            Terminar consulta
          </Button>
        ))}
      {terminar.isError && (
        <p role="alert" className="text-sm text-error">
          {mensajeDe(terminar.error)}
        </p>
      )}

      <NotaEnDesarrollo titulo="Nota permanente del paciente" />
      <NotaEnDesarrollo titulo="Nota de esta consulta" />
    </aside>
  )
}

/** Las notas se conectan en la historia 2; mientras tanto el área se ve pero no guarda. */
function NotaEnDesarrollo({ titulo }: { titulo: string }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium text-tinta">
      <span className="flex items-center justify-between">
        {titulo}
        <span className="rounded-pildora bg-crema px-2 py-0.5 text-xs font-normal text-secundario">
          En desarrollo
        </span>
      </span>
      <textarea
        disabled
        rows={4}
        className="resize-none rounded-campo border border-linea bg-salvia/50 p-2 text-sm font-normal"
      />
    </label>
  )
}
