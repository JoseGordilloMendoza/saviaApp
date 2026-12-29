import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Sector,
  type PieSectorShapeProps,
} from 'recharts'
import { Trash2 } from 'lucide-react'
import { api } from '@/api/cliente'
import { Campo } from '@/componentes/Campo'
import { mensajeDe } from '@/componentes/errores'
import { formatearNumero, formatearPorciones } from '@/componentes/formato'
import { useConsulta } from '../clinicos/useConsulta'
import { Selector, Tarjeta } from '../clinicos/ui'
import { BuscadorComida, type ComidaElegida } from '../BuscadorComida'
import type { Cantidad, ItemRecordatorio, Recordatorio } from './tipos'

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

const cantidadDe = (i: ItemRecordatorio) => {
  if (i.tipo === 'receta' && i.porciones != null) return formatearPorciones(i.porciones)
  return i.cantidad_g != null ? `${formatearNumero(i.cantidad_g)} g` : ''
}

/** Total de kcal en el centro; al señalar un macronutriente, su porcentaje y sus gramos. */
function CentroDelGrafico({
  activo,
  recordatorio,
}: {
  activo: (typeof MACROS)[number] | undefined
  recordatorio: Recordatorio
}) {
  const [clave, nombre] = activo ?? []
  return (
    <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
      <p className="font-heading text-2xl font-semibold text-bosque">
        {clave
          ? texto(recordatorio.porcentajes[clave], 0)
          : texto(recordatorio.totales.energia_kcal, 0)}
      </p>
      {clave && (
        <p className="text-xs text-secundario">
          {texto(recordatorio.totales[clave])}
          <br />
          {nombre}
        </p>
      )}
    </div>
  )
}

export function RecordatorioPantalla() {
  const { consultaId } = useConsulta()
  const cliente = useQueryClient()
  const clave = ['recordatorio', consultaId]
  const [tiempo, setTiempo] = useState('Desayuno')
  /** Macronutriente señalado con el cursor o el teclado: su sector se agranda (FR-058). */
  const [activo, setActivo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const datos = useQuery({
    queryKey: clave,
    queryFn: () => api.get<Recordatorio>(`consultas/${consultaId}/recordatorio/`),
    refetchOnWindowFocus: false,
  })
  const refrescar = () => cliente.invalidateQueries({ queryKey: clave })
  const agregar = useMutation({
    mutationFn: (elegida: ComidaElegida) =>
      api.post(`consultas/${consultaId}/recordatorio/items/`, {
        tiempo_comida: tiempo,
        ...elegida,
      }),
    onSuccess: () => {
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
    return p && p.valor !== null ? [{ clave: k, nombre, color, valor: p.valor }] : []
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
            <BuscadorComida
              ocupado={agregar.isPending}
              agregar={(elegida, alTerminar) => agregar.mutate(elegida, { onSuccess: alTerminar })}
            />
          </div>
        </Tarjeta>
        <Tarjeta titulo="Total del día">
          <p className="text-sm text-tinta">
            Energía: <strong>{texto(r.totales.energia_kcal, 0)}</strong>
          </p>
          {sector.length > 0 ? (
            <div
              className="relative mt-3 h-56"
              role="img"
              aria-label="Reparto de la energía por macronutriente"
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={sector}
                    dataKey="valor"
                    nameKey="nombre"
                    innerRadius={62}
                    outerRadius={92}
                    isAnimationActive={false}
                    onMouseEnter={(_, i) => setActivo(sector[i].clave)}
                    onMouseLeave={() => setActivo(null)}
                    shape={(p: PieSectorShapeProps) => (
                      <Sector
                        {...p}
                        outerRadius={p.outerRadius + (sector[p.index]?.clave === activo ? 10 : 0)}
                      />
                    )}
                  >
                    {sector.map((s) => (
                      <Cell key={s.clave} fill={s.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <CentroDelGrafico activo={MACROS.find(([k]) => k === activo)} recordatorio={r} />
            </div>
          ) : (
            <p className="mt-3 text-sm text-secundario">
              Sin gráfico: faltan datos de algún macronutriente (no disponible).
            </p>
          )}
          <ul className="mt-3 flex flex-col gap-1 text-sm">
            {MACROS.map(([k, nombre, color]) => (
              <li key={k}>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-campo px-2 py-1 text-left outline-none hover:bg-crema focus-visible:ring-2 focus-visible:ring-verde"
                  onMouseEnter={() => setActivo(k)}
                  onMouseLeave={() => setActivo(null)}
                  onFocus={() => setActivo(k)}
                  onBlur={() => setActivo(null)}
                >
                  <span
                    aria-hidden
                    className="size-3 shrink-0 rounded-full"
                    style={{ backgroundColor: color }}
                  />
                  {nombre}: {texto(r.totales[k])} · {texto(r.porcentajes[k])} de la energía
                </button>
              </li>
            ))}
          </ul>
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
                <span>{cantidadDe(i)}</span>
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
