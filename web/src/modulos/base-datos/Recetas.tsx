import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/cliente'
import { Campo } from '@/componentes/Campo'
import { mensajeDe } from '@/componentes/errores'
import { formatearNumero } from '@/componentes/formato'
import { aNumero } from '@/modulos/consulta/clinicos/ModuloAutoguardado'
import { Tarjeta } from '@/modulos/consulta/clinicos/ui'
import type { Alimento, Nutriente, Pagina, Receta } from './tipos'
import { TituloVista, Vista } from '@/componentes/Vista'
import { Plus } from 'lucide-react'
import { PanelLateral } from '@/componentes/PanelLateral'
import { Button } from '@/components/ui/button'

const texto = (n?: Nutriente, unidad = '') =>
  !n || n.valor === null ? 'No disponible' : `${formatearNumero(n.valor, 1)} ${unidad}`.trim()

interface Fila {
  alimento: string
  nombre: string
  cantidad_g: string
}

export default function Recetas() {
  const cliente = useQueryClient()
  const lista = useQuery({
    queryKey: ['recetas'],
    queryFn: () => api.get<Pagina<Receta>>('recetas/', { consulta: { page_size: 50 } }),
  })
  const [nombre, setNombre] = useState('')
  const [porciones, setPorciones] = useState('1')
  const [preparacion, setPreparacion] = useState('')
  const [filas, setFilas] = useState<Fila[]>([])
  const [q, setQ] = useState('')
  const [cantidad, setCantidad] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [panel, setPanel] = useState(false)
  const busqueda = useQuery({
    queryKey: ['alimentos-receta', q],
    enabled: q.trim().length > 1,
    queryFn: () => api.get<Pagina<Alimento>>('alimentos/', { consulta: { q, page_size: 8 } }),
  })
  const refrescar = () => void cliente.invalidateQueries({ queryKey: ['recetas'] })
  const crear = useMutation({
    mutationFn: () =>
      api.post('recetas/', {
        nombre,
        preparacion,
        porciones: Number(porciones) || 1,
        ingredientes: filas.map((f) => ({
          alimento: f.alimento,
          cantidad_g: aNumero(f.cantidad_g),
        })),
      }),
    onSuccess: () => {
      setNombre('')
      setPreparacion('')
      setFilas([])
      setError(null)
      setPanel(false)
      refrescar()
    },
    onError: (e) => setError(mensajeDe(e)),
  })
  const quitar = useMutation({
    mutationFn: (id: string) => api.eliminar(`recetas/${id}/`),
    onSuccess: refrescar,
  })

  return (
    <Vista>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TituloVista>Base de datos · Recetas</TituloVista>
        <Button onClick={() => setPanel(true)}>
          <Plus aria-hidden /> Nueva receta
        </Button>
      </div>
      {lista.data?.results.length === 0 && (
        <p className="text-sm text-secundario">Aún no hay recetas.</p>
      )}
      <ul className="flex flex-col gap-3">
        {lista.data?.results.map((r) => (
          <li key={r.id}>
            <Tarjeta>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold">{r.nombre}</h2>
                <span className="text-xs text-secundario">{r.porciones} porción(es)</span>
                <button
                  type="button"
                  className="ml-auto text-sm text-error"
                  onClick={() => quitar.mutate(r.id)}
                >
                  Quitar
                </button>
              </div>
              <p className="text-sm text-secundario">
                {r.ingredientes
                  .map((i) => `${i.nombre} (${i.estado}) ${i.cantidad_g} g`)
                  .join(', ') || 'Sin ingredientes'}
              </p>
              <p className="mt-1 text-sm">
                Por porción: {texto(r.nutrientes.por_porcion.energia_kcal, 'kcal')} · proteínas{' '}
                {texto(r.nutrientes.por_porcion.proteinas_g, 'g')} · carbohidratos{' '}
                {texto(r.nutrientes.por_porcion.carbohidratos_g, 'g')} · grasas{' '}
                {texto(r.nutrientes.por_porcion.grasas_g, 'g')}
              </p>
              <p className="text-xs text-secundario">
                Energía: proteínas {texto(r.nutrientes.porcentaje_energia.proteinas_g, '%')} ·
                carbohidratos {texto(r.nutrientes.porcentaje_energia.carbohidratos_g, '%')} · grasas{' '}
                {texto(r.nutrientes.porcentaje_energia.grasas_g, '%')}
              </p>
            </Tarjeta>
          </li>
        ))}
      </ul>
      <PanelLateral abierto={panel} titulo="Nueva receta" alCerrar={() => setPanel(false)}>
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
          <div className="flex flex-wrap gap-3">
            <Campo etiqueta="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} />
            <Campo
              etiqueta="Porciones"
              inputMode="numeric"
              value={porciones}
              onChange={(e) => setPorciones(e.target.value)}
              className="w-24"
            />
          </div>
          <Campo
            etiqueta="Preparación"
            value={preparacion}
            onChange={(e) => setPreparacion(e.target.value)}
          />
          <ul className="text-sm">
            {filas.map((f, i) => (
              <li key={i} className="flex items-center gap-2">
                {f.nombre} · {f.cantidad_g} g
                <button
                  type="button"
                  className="text-error"
                  onClick={() => setFilas(filas.filter((_, j) => j !== i))}
                >
                  Quitar
                </button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-end gap-2">
            <Campo etiqueta="Buscar ingrediente" value={q} onChange={(e) => setQ(e.target.value)} />
            <Campo
              etiqueta="Cantidad (g)"
              inputMode="decimal"
              value={cantidad}
              onChange={(e) => setCantidad(e.target.value)}
              className="w-28"
            />
          </div>
          <ul className="flex flex-wrap gap-2">
            {busqueda.data?.results.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  className="rounded-pildora border border-linea px-3 py-1 text-sm"
                  onClick={() => {
                    if (!aNumero(cantidad)) return setError('Escribe la cantidad en gramos.')
                    setFilas([
                      ...filas,
                      { alimento: a.id, nombre: `${a.nombre} (${a.estado})`, cantidad_g: cantidad },
                    ])
                    setError(null)
                  }}
                >
                  Agregar {a.nombre} ({a.estado})
                </button>
              </li>
            ))}
          </ul>
          <Button type="submit" disabled={crear.isPending} className="self-start">
            Guardar receta
          </Button>
        </form>
      </PanelLateral>
    </Vista>
  )
}
