import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/cliente'
import { Campo } from '@/componentes/Campo'
import { mensajeDe } from '@/componentes/errores'
import { aNumero } from '@/modulos/consulta/clinicos/ModuloAutoguardado'
import { Tarjeta } from '@/modulos/consulta/clinicos/ui'
import type { Alimento, MedidaCasera, Pagina } from './tipos'

export default function MedidasCaseras() {
  const cliente = useQueryClient()
  const lista = useQuery({
    queryKey: ['medidas'],
    queryFn: () => api.get<MedidaCasera[]>('medidas-caseras/'),
  })
  const [nombre, setNombre] = useState('')
  const [q, setQ] = useState('')
  const [gramos, setGramos] = useState('')
  const [elegido, setElegido] = useState<Alimento | null>(null)
  const [error, setError] = useState<string | null>(null)
  const busqueda = useQuery({
    queryKey: ['alimentos-medida', q],
    enabled: q.trim().length > 1,
    queryFn: () => api.get<Pagina<Alimento>>('alimentos/', { consulta: { q, page_size: 6 } }),
  })
  const refrescar = () => void cliente.invalidateQueries({ queryKey: ['medidas'] })
  const crear = useMutation({
    mutationFn: () =>
      api.post('medidas-caseras/', {
        nombre,
        equivalencias:
          elegido && aNumero(gramos) ? [{ alimento: elegido.id, gramos: aNumero(gramos) }] : [],
      }),
    onSuccess: () => {
      setNombre('')
      setElegido(null)
      setGramos('')
      setError(null)
      refrescar()
    },
    onError: (e) => setError(mensajeDe(e)),
  })
  const quitar = useMutation({
    mutationFn: (id: string) => api.eliminar(`medidas-caseras/${id}/`),
    onSuccess: refrescar,
  })
  return (
    <section className="mx-auto flex w-full max-w-4xl flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold text-bosque">Base de datos · Medidas caseras</h1>
      <ul className="flex flex-col gap-2">
        {lista.data?.map((m) => (
          <li key={m.id}>
            <Tarjeta>
              <div className="flex items-center gap-2">
                <strong>{m.nombre}</strong>
                <span className="text-xs text-secundario">
                  {m.origen === 'comun' ? 'Común' : 'Propia'} · {m.equivalencias.length}{' '}
                  equivalencia(s)
                </span>
                {m.origen === 'propia' && (
                  <button
                    type="button"
                    className="ml-auto text-sm text-error"
                    onClick={() => quitar.mutate(m.id)}
                  >
                    Quitar
                  </button>
                )}
              </div>
            </Tarjeta>
          </li>
        ))}
      </ul>
      <Tarjeta titulo="Nueva medida casera">
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            crear.mutate()
          }}
        >
          {error && (
            <p role="alert" className="text-sm text-error">
              {error}
            </p>
          )}
          <Campo etiqueta="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} />
          <div className="flex flex-wrap items-end gap-2">
            <Campo
              etiqueta="Alimento de la equivalencia"
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setElegido(null)
              }}
            />
            <Campo
              etiqueta="Gramos"
              inputMode="decimal"
              value={gramos}
              onChange={(e) => setGramos(e.target.value)}
              className="w-28"
            />
          </div>
          <ul className="flex flex-wrap gap-2">
            {busqueda.data?.results.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  aria-pressed={elegido?.id === a.id}
                  className="rounded-pildora border border-linea px-3 py-1 text-sm"
                  onClick={() => setElegido(a)}
                >
                  {a.nombre} ({a.estado})
                </button>
              </li>
            ))}
          </ul>
          <button
            type="submit"
            className="h-10 self-start rounded-campo bg-bosque px-3 text-sm text-white"
            disabled={crear.isPending}
          >
            Guardar medida
          </button>
        </form>
      </Tarjeta>
    </section>
  )
}
