import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Cell, Pie, PieChart, ResponsiveContainer, Sector, Tooltip } from 'recharts'
import { Trash2 } from 'lucide-react'
import { api } from '@/api/cliente'
import { Campo } from '@/componentes/Campo'
import { mensajeDe } from '@/componentes/errores'
import { formatearNumero } from '@/componentes/formato'
import { useConsulta } from '../clinicos/useConsulta'
import { Selector, Tarjeta, filas } from '../clinicos/ui'
import type { Cantidad, Recordatorio } from './tipos'

const TIEMPOS = ['Desayuno', 'Media mañana', 'Almuerzo', 'Media tarde', 'Cena', 'Otro']
const MACROS: [string, string, string][] = [
  ['proteinas_g', 'Proteínas', '#2f6b3f'],
  ['carbohidratos_g', 'Carbohidratos', '#d99a2b'],
  ['grasas_g', 'Grasas', '#b5502f'],
]

const texto = (c: Cantidad | undefined, decimales: 0 | 1 | 2 = 1) =>
  !c || c.valor === null
    ? 'no disponible'
    : `${formatearNumero(c.valor, decimales)} ${'unidad' in c ? c.unidad : ''}`.trim()

// Al pasar el cursor, el sector se agranda (FR-058).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sectorAgrandado = (props: any) => (
  <Sector {...props} outerRadius={(props.outerRadius ?? 0) + 8} />
)

export function RecordatorioPantalla() {
  const { consultaId } = useConsulta()
  const cliente = useQueryClient()
  const clave = ['recordatorio', consultaId]
  const [tiempo, setTiempo] = useState('Desayuno')
  const [busqueda, setBusqueda] = useState('')
  const [gramos, setGramos] = useState('')
  const [error, setError] = useState<string | null>(null)

  const datos = useQuery({
    queryKey: clave,
    queryFn: () => api.get<Recordatorio>(`consultas/${consultaId}/recordatorio/`),
    refetchOnWindowFocus: false,
  })
  const resultados = useQuery({
    queryKey: ['alimentos-busqueda', busqueda],
    queryFn: () =>
      api.get<{ results: { id: string; nombre: string; estado: string }[] }>(
        `alimentos/?q=${encodeURIComponent(busqueda)}&page_size=8`,
      ),
    enabled: busqueda.trim().length >= 2,
  })
  const refrescar = () => cliente.invalidateQueries({ queryKey: clave })
  const agregar = useMutation({
    mutationFn: (alimento: string) =>
      api.post(`consultas/${consultaId}/recordatorio/items/`, {
        tiempo_comida: tiempo,
        tipo: 'alimento',
        alimento,
        cantidad_g: Number(gramos.replace(',', '.')),
      }),
    onSuccess: () => {
      setBusqueda('')
      setError(null)
      refrescar()
    },
    onError: (e) => setError(mensajeDe(e)),
  })
  const quitar = useMutation({
    mutationFn: (id: string) => api.eliminar(`consultas/${consultaId}/recordatorio/items/${id}/`),
    onSuccess: refrescar,
    onError: (e) => setError(mensajeDe(e)),
  })
  const comentar = useMutation({
    mutationFn: (v: { version: number; comentario: string }) =>
      api.patch(`consultas/${consultaId}/recordatorio/`, v),
    onSuccess: refrescar,
    onError: (e) => setError(mensajeDe(e)),
  })

  if (datos.isPending)
    return (
      <p role="status" className="p-6 text-secundario">
        Cargando…
      </p>
    )
  if (datos.error)
    return (
      <p role="alert" className="p-6 text-error">
        {mensajeDe(datos.error)}
      </p>
    )
  const r = datos.data
  const sector = MACROS.flatMap(([k, nombre, color]) => {
    const p = r.porcentajes[k]
    return p && p.valor !== null ? [{ nombre, color, valor: p.valor }] : []
  })

  return (
    <section aria-labelledby="titulo-modulo" className="flex flex-col gap-5 p-6">
      <h2 id="titulo-modulo" className="text-xl font-semibold text-bosque">
        3.2 Recordatorio de 24 horas
      </h2>
      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <Tarjeta titulo="Agregar lo que comió">
          <div className="flex flex-col gap-3">
            <Selector
              etiqueta="Tiempo de comida"
              value={tiempo}
              onChange={(e) => setTiempo(e.target.value)}
            >
              {TIEMPOS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Selector>
            <Campo
              etiqueta="Buscar alimento"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
            <Campo
              etiqueta="Peso neto (g)"
              inputMode="decimal"
              value={gramos}
              onChange={(e) => setGramos(e.target.value)}
            />
            <ul className="flex flex-col gap-1">
              {filas(resultados.data).map((a) => (
                <li key={a.id}>
                  <button
                    type="button"
                    className="w-full rounded-campo px-2 py-1.5 text-left text-sm hover:bg-crema disabled:opacity-50"
                    disabled={!gramos || agregar.isPending}
                    onClick={() => agregar.mutate(a.id)}
                  >
                    {a.nombre} <span className="text-secundario">({a.estado})</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="text-xs text-secundario">
              Escribe el peso y toca el alimento para agregarlo.
            </p>
          </div>
        </Tarjeta>
        <Tarjeta titulo="Total del día">
          <p className="text-sm text-tinta">
            Energía: <strong>{texto(r.totales.energia_kcal, 0)}</strong>
          </p>
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {MACROS.map(([k, nombre]) => (
              <li key={k}>
                {nombre}: {texto(r.totales[k])} · {texto(r.porcentajes[k])} de la energía
              </li>
            ))}
          </ul>
          {sector.length > 0 ? (
            <div
              className="mt-3 h-52"
              role="img"
              aria-label="Reparto de la energía por macronutriente"
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={sector}
                    dataKey="valor"
                    nameKey="nombre"
                    innerRadius={40}
                    outerRadius={70}
                    activeShape={sectorAgrandado}
                  >
                    {sector.map((s) => (
                      <Cell key={s.nombre} fill={s.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => `${formatearNumero(Number(v), 1)} %`} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="mt-3 text-sm text-secundario">
              Sin gráfico: faltan datos de algún macronutriente (no disponible).
            </p>
          )}
        </Tarjeta>
      </div>
      <Tarjeta titulo="Alimentos registrados">
        {r.items.length === 0 ? (
          <p className="text-sm text-secundario">Aún no hay alimentos en el recordatorio.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-linea">
            {r.items.map((i) => (
              <li key={i.id} className="flex items-center gap-3 py-2 text-sm">
                <span className="w-28 text-secundario">{i.tiempo_comida}</span>
                <span className="flex-1">{i.nombre}</span>
                <span>{i.cantidad_g != null ? `${formatearNumero(i.cantidad_g)} g` : ''}</span>
                <button
                  type="button"
                  aria-label={`Quitar ${i.nombre}`}
                  onClick={() => quitar.mutate(i.id)}
                  className="rounded-campo p-1.5 text-secundario hover:bg-crema"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
      <Campo
        etiqueta="Comentario"
        defaultValue={r.comentario}
        onBlur={(e) =>
          e.target.value !== r.comentario &&
          comentar.mutate({ version: r.version, comentario: e.target.value })
        }
      />
    </section>
  )
}
