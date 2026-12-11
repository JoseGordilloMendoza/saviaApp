import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/cliente'
import { Campo } from '@/componentes/Campo'
import { mensajeDe } from '@/componentes/errores'
import { Provisional, aNumero } from '@/modulos/consulta/clinicos/ModuloAutoguardado'
import { Tarjeta, filas } from '@/modulos/consulta/clinicos/ui'
import type { ExamenCatalogo } from '@/modulos/consulta/clinicos/tipos'

/** Base de datos de exámenes (FR-018): referencias editables y exámenes propios. */
export default function ExamenesBase() {
  const cliente = useQueryClient()
  const q = useQuery({
    queryKey: ['examenes-catalogo'],
    queryFn: () =>
      api.get<ExamenCatalogo[] | { results: ExamenCatalogo[] }>('examenes-catalogo/', {
        consulta: { page_size: 100 },
      }),
  })
  const [error, setError] = useState<string | null>(null)
  const [nuevo, setNuevo] = useState({ nombre: '', unidad: '' })
  const refrescar = () => void cliente.invalidateQueries({ queryKey: ['examenes-catalogo'] })
  const editar = useMutation({
    mutationFn: (p: { e: ExamenCatalogo; campo: string; valor: unknown }) =>
      api.patch(`examenes-catalogo/${p.e.id}/`, { [p.campo]: p.valor, version: p.e.version }),
    onSuccess: () => {
      setError(null)
      refrescar()
    },
    onError: (e) => setError(mensajeDe(e)),
  })
  const crear = useMutation({
    mutationFn: () =>
      api.post('examenes-catalogo/', {
        ...nuevo,
        categoria: 'bioquimico',
        tipo_resultado: 'numerico',
      }),
    onSuccess: () => {
      setNuevo({ nombre: '', unidad: '' })
      setError(null)
      refrescar()
    },
    onError: (e) => setError(mensajeDe(e)),
  })
  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold text-bosque">Base de datos · Exámenes</h1>
      <p className="text-sm text-secundario">
        Los valores de referencia marcados como provisionales se confirman con la clienta.
      </p>
      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
      {q.isPending && <p role="status">Cargando…</p>}
      {filas(q.data).map((e) => (
        <Tarjeta key={`${e.id}-${e.version}`}>
          <div className="flex flex-wrap items-end gap-2">
            <h2 className="mr-2 self-center text-base font-semibold">{e.nombre}</h2>
            {e.referencia_provisional && <Provisional duda="P-07" />}
            {e.tipo_resultado === 'numerico' && (
              <>
                <Campo
                  etiqueta="Mínimo"
                  inputMode="decimal"
                  defaultValue={e.referencia_min ?? ''}
                  onBlur={(ev) =>
                    aNumero(ev.target.value) !== e.referencia_min &&
                    editar.mutate({ e, campo: 'referencia_min', valor: aNumero(ev.target.value) })
                  }
                  className="w-28"
                />
                <Campo
                  etiqueta="Máximo"
                  inputMode="decimal"
                  defaultValue={e.referencia_max ?? ''}
                  onBlur={(ev) =>
                    aNumero(ev.target.value) !== e.referencia_max &&
                    editar.mutate({ e, campo: 'referencia_max', valor: aNumero(ev.target.value) })
                  }
                  className="w-28"
                />
              </>
            )}
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={e.visible}
                onChange={(ev) => editar.mutate({ e, campo: 'visible', valor: ev.target.checked })}
              />
              Visible
            </label>
          </div>
        </Tarjeta>
      ))}
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(ev) => {
          ev.preventDefault()
          crear.mutate()
        }}
      >
        <Campo
          etiqueta="Nuevo examen"
          value={nuevo.nombre}
          onChange={(ev) => setNuevo({ ...nuevo, nombre: ev.target.value })}
        />
        <Campo
          etiqueta="Unidad"
          value={nuevo.unidad}
          onChange={(ev) => setNuevo({ ...nuevo, unidad: ev.target.value })}
          className="w-28"
        />
        <button type="submit" className="h-10 rounded-campo bg-bosque px-3 text-sm text-white">
          Crear
        </button>
      </form>
    </section>
  )
}
