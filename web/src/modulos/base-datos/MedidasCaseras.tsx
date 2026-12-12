import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/cliente'
import { Campo } from '@/componentes/Campo'
import { mensajeDe } from '@/componentes/errores'
import { formatearNumero } from '@/componentes/formato'
import { aNumero } from '@/modulos/consulta/clinicos/ModuloAutoguardado'
import { Tarjeta } from '@/modulos/consulta/clinicos/ui'
import type { Alimento, MedidaCasera, Pagina } from './tipos'
import { TituloVista, Vista } from '@/componentes/Vista'
import { Plus } from 'lucide-react'
import { PanelLateral } from '@/componentes/PanelLateral'
import { Button } from '@/components/ui/button'

const quitarAcentos = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

export default function MedidasCaseras() {
  const cliente = useQueryClient()
  const lista = useQuery({
    queryKey: ['medidas'],
    queryFn: () => api.get<MedidaCasera[]>('medidas-caseras/'),
  })
  const [nombre, setNombre] = useState('')
  const [q, setQ] = useState('')
  const [filtro, setFiltro] = useState('')
  const [gramos, setGramos] = useState('')
  const [elegido, setElegido] = useState<Alimento | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [panel, setPanel] = useState(false)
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
      setPanel(false)
      refrescar()
    },
    onError: (e) => setError(mensajeDe(e)),
  })
  const quitar = useMutation({
    mutationFn: (id: string) => api.eliminar(`medidas-caseras/${id}/`),
    onSuccess: refrescar,
  })
  const texto = quitarAcentos(filtro.trim())
  const visibles = (lista.data ?? []).filter(
    (m) =>
      !texto ||
      quitarAcentos(m.nombre).includes(texto) ||
      m.equivalencias.some((e) => quitarAcentos(e.alimento_nombre ?? '').includes(texto)),
  )
  return (
    <Vista>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TituloVista>Base de datos · Medidas caseras</TituloVista>
        <Button onClick={() => setPanel(true)}>
          <Plus aria-hidden /> Agregar medida
        </Button>
      </div>
      <Campo
        etiqueta="Buscar por medida o alimento"
        value={filtro}
        onChange={(e) => setFiltro(e.target.value)}
        placeholder="Taza, cucharada, arroz…"
      />
      {lista.data && (
        <p className="text-sm text-secundario" aria-live="polite">
          {visibles.length} de {lista.data.length} medidas
        </p>
      )}
      <ul className="flex flex-col gap-3">
        {visibles.map((m) => (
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
              {m.equivalencias.length > 0 && (
                <details className="mt-2 text-sm">
                  <summary className="cursor-pointer text-bosque">Ver gramos por alimento</summary>
                  <ul className="mt-1 flex flex-col gap-0.5">
                    {m.equivalencias.map((e) => (
                      <li key={e.alimento} className="flex justify-between gap-3">
                        <span>
                          {e.alimento_nombre ?? 'Alimento'}
                          {e.alimento_estado && (
                            <span className="text-xs text-secundario"> ({e.alimento_estado})</span>
                          )}
                        </span>
                        <span>{formatearNumero(e.gramos, 1)} g</span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </Tarjeta>
          </li>
        ))}
      </ul>
      <PanelLateral abierto={panel} titulo="Nueva medida casera" alCerrar={() => setPanel(false)}>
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
          <Button type="submit" disabled={crear.isPending} className="self-start">
            Guardar medida
          </Button>
        </form>
      </PanelLateral>
    </Vista>
  )
}
