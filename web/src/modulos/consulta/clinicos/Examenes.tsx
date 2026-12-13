import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '@/api/cliente'
import { Campo } from '@/componentes/Campo'
import { mensajeDe } from '@/componentes/errores'
import { formatearFecha, formatearNumero } from '@/componentes/formato'
import { Provisional, aNumero } from './ModuloAutoguardado'
import { useConsulta } from './useConsulta'
import { Selector, Tarjeta, filas } from './ui'
import {
  MINUTOS_CURVA,
  type ExamenCatalogo,
  type ExamenDelPaciente,
  type ResultadoExamen,
} from './tipos'

const TEXTO_ESTADO = { bajo: 'Bajo', normal: 'Normal', alto: 'Alto' } as const
const hoy = () => new Date().toISOString().slice(0, 10)

function Grafica({
  examen,
  resultados,
}: {
  examen: ExamenDelPaciente
  resultados: ResultadoExamen[]
}) {
  const datos = resultados
    .filter((r) => r.valor !== null)
    .map((r) => ({ fecha: r.fecha, valor: r.valor }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
  if (datos.length < 1)
    return <p className="text-sm text-secundario">Sin resultados para graficar.</p>
  const { referencia_min: min, referencia_max: max } = examen.referencia_efectiva
  return (
    <div className="h-48 w-full" role="img" aria-label={`Evolución de ${examen.nombre}`}>
      <ResponsiveContainer>
        <LineChart data={datos}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="fecha" tickFormatter={formatearFecha} />
          <YAxis domain={['auto', 'auto']} />
          <Tooltip labelFormatter={(fecha) => formatearFecha(String(fecha))} />
          {min !== null && max !== null && <ReferenceArea y1={min} y2={max} fillOpacity={0.12} />}
          <Line type="monotone" dataKey="valor" strokeWidth={2} dot />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

function TarjetaExamen({
  examen,
  pacienteId,
  consultaId,
  todas,
}: {
  examen: ExamenDelPaciente
  pacienteId: string
  consultaId: string
  todas: boolean
}) {
  const cliente = useQueryClient()
  const clave = ['resultados', pacienteId, examen.id]
  const q = useQuery({
    queryKey: clave,
    queryFn: () =>
      api.get<ResultadoExamen[] | { results: ResultadoExamen[] }>(
        `pacientes/${pacienteId}/resultados/`,
        { consulta: { examen: examen.id, page_size: 100 } },
      ),
  })
  const resultados = filas(q.data)
  const [fecha, setFecha] = useState(hoy())
  const [valor, setValor] = useState('')
  const [texto, setTexto] = useState('')
  const [curva, setCurva] = useState<Record<string, string>>({})
  const [refMin, setRefMin] = useState('')
  const [refMax, setRefMax] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [abierta, setAbierta] = useState(todas)

  const guardar = useMutation({
    mutationFn: () => {
      const cuerpo: Record<string, unknown> = { examen: examen.id, consulta: consultaId, fecha }
      if (examen.tipo_resultado === 'numerico') cuerpo.valor = aNumero(valor)
      else if (examen.tipo_resultado === 'curva')
        cuerpo.valores_curva = Object.fromEntries(
          Object.entries(curva)
            .filter(([, v]) => v !== '')
            .map(([k, v]) => [k, aNumero(v)]),
        )
      else cuerpo.valor_texto = texto
      return api.post<ResultadoExamen>(`pacientes/${pacienteId}/resultados/`, cuerpo)
    },
    onSuccess: () => {
      setValor('')
      setTexto('')
      setCurva({})
      setError(null)
      void cliente.invalidateQueries({ queryKey: clave })
    },
    onError: (e) => setError(mensajeDe(e)),
  })
  const referencia = useMutation({
    mutationFn: () =>
      api.put(`pacientes/${pacienteId}/examenes/${examen.id}/referencia/`, {
        referencia_min: aNumero(refMin),
        referencia_max: aNumero(refMax),
      }),
    onSuccess: () =>
      void cliente.invalidateQueries({ queryKey: ['examenes-paciente', pacienteId] }),
    onError: (e) => setError(mensajeDe(e)),
  })
  const archivo = useMutation({
    mutationFn: ({ id, f }: { id: string; f: File }) => {
      const datos = new FormData()
      datos.append('archivo', f)
      return api.post(`pacientes/${pacienteId}/resultados/${id}/archivo/`, datos)
    },
    onSuccess: () => void cliente.invalidateQueries({ queryKey: clave }),
    onError: (e) => setError(mensajeDe(e)),
  })

  const ref = examen.referencia_efectiva
  return (
    <Tarjeta>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-base font-semibold text-bosque">{examen.nombre}</h3>
        {examen.unidad && <span className="text-sm text-secundario">({examen.unidad})</span>}
        {examen.referencia_provisional && !ref.propia && <Provisional duda="P-07" />}
        <button
          type="button"
          className="ml-auto text-sm text-verde underline"
          onClick={() => setAbierta(!abierta)}
          aria-expanded={abierta}
        >
          {abierta ? 'Ocultar' : 'Ver'}
        </button>
      </div>
      <p className="text-sm text-secundario">
        Referencia: {ref.referencia_min !== null ? formatearNumero(ref.referencia_min, 2) : '—'} a{' '}
        {ref.referencia_max !== null ? formatearNumero(ref.referencia_max, 2) : '—'}
        {ref.propia && ' (propia de este paciente)'}
      </p>
      {abierta && (
        <div className="mt-3 flex flex-col gap-3">
          {error && (
            <p role="alert" className="text-sm text-error">
              {error}
            </p>
          )}
          {examen.tipo_resultado === 'numerico' && (
            <Grafica examen={examen} resultados={resultados} />
          )}
          <ul className="flex flex-col gap-1 text-sm">
            {resultados.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-2">
                <span>{formatearFecha(r.fecha)}</span>
                <span>
                  {examen.tipo_resultado === 'curva' && r.valores_curva
                    ? Object.entries(r.valores_curva)
                        .map(([m, v]) => `${m} min: ${v}`)
                        .join(' · ')
                    : r.valor !== null
                      ? formatearNumero(r.valor, 2)
                      : r.valor_texto}
                </span>
                {r.estado && (
                  <span className="rounded-pildora bg-crema px-2 text-xs">
                    {TEXTO_ESTADO[r.estado]}
                  </span>
                )}
                {r.archivo_url ? (
                  <a
                    className="text-verde underline"
                    href={r.archivo_url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Ver archivo
                  </a>
                ) : (
                  <label className="cursor-pointer text-verde underline">
                    Subir archivo
                    <input
                      type="file"
                      className="sr-only"
                      accept="application/pdf,image/*"
                      onChange={(e) =>
                        e.target.files?.[0] && archivo.mutate({ id: r.id, f: e.target.files[0] })
                      }
                    />
                  </label>
                )}
              </li>
            ))}
          </ul>
          <form
            className="flex flex-wrap items-end gap-2 border-t border-linea pt-3"
            onSubmit={(e) => {
              e.preventDefault()
              guardar.mutate()
            }}
          >
            <Campo
              etiqueta="Fecha"
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
            />
            {examen.tipo_resultado === 'numerico' && (
              <Campo
                etiqueta="Resultado"
                inputMode="decimal"
                value={valor}
                onChange={(e) => setValor(e.target.value)}
              />
            )}
            {examen.tipo_resultado === 'cualitativo' && (
              <Campo
                etiqueta="Resultado"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
              />
            )}
            {examen.tipo_resultado === 'curva' &&
              MINUTOS_CURVA.map((m) => (
                <Campo
                  key={m}
                  etiqueta={`${m} min`}
                  inputMode="decimal"
                  value={curva[m] ?? ''}
                  onChange={(e) => setCurva({ ...curva, [m]: e.target.value })}
                  className="w-24"
                />
              ))}
            <button
              type="submit"
              className="h-10 rounded-campo bg-bosque px-3 text-sm text-white"
              disabled={guardar.isPending}
            >
              Registrar
            </button>
          </form>
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              referencia.mutate()
            }}
          >
            <Campo
              etiqueta="Referencia mínima (este paciente)"
              inputMode="decimal"
              value={refMin}
              onChange={(e) => setRefMin(e.target.value)}
            />
            <Campo
              etiqueta="Referencia máxima (este paciente)"
              inputMode="decimal"
              value={refMax}
              onChange={(e) => setRefMax(e.target.value)}
            />
            <button type="submit" className="h-10 rounded-campo border border-linea px-3 text-sm">
              Editar referencia
            </button>
          </form>
        </div>
      )}
    </Tarjeta>
  )
}

export function ExamenesPantalla() {
  const { consultaId, pacienteId } = useConsulta()
  const cliente = useQueryClient()
  const claveLista = ['examenes-paciente', pacienteId]
  const lista = useQuery({
    queryKey: claveLista,
    enabled: !!pacienteId,
    queryFn: () => api.get<ExamenDelPaciente[]>(`pacientes/${pacienteId}/examenes/`),
  })
  const catalogo = useQuery({
    queryKey: ['examenes-catalogo'],
    queryFn: () =>
      api.get<ExamenCatalogo[] | { results: ExamenCatalogo[] }>('examenes-catalogo/', {
        consulta: { page_size: 100 },
      }),
  })
  const [todas, setTodas] = useState(false)
  const elegir = useMutation({
    mutationFn: (ids: string[]) => api.put(`pacientes/${pacienteId}/examenes/`, { examenes: ids }),
    onSuccess: () => void cliente.invalidateQueries({ queryKey: claveLista }),
  })
  if (lista.isPending)
    return (
      <p role="status" className="p-6 text-secundario">
        Cargando…
      </p>
    )
  if (lista.error)
    return (
      <p role="alert" className="p-6 text-error">
        {mensajeDe(lista.error)}
      </p>
    )
  const elegidos = lista.data
  const ids = elegidos.map((e) => e.id)
  const disponibles = filas(catalogo.data).filter((e) => e.visible && !ids.includes(e.id))
  return (
    <section className="flex flex-col gap-5 p-6">
      <header className="flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-semibold text-bosque">1.4 Exámenes clínicos</h2>
        <button
          type="button"
          className="rounded-campo border border-linea px-3 py-1.5 text-sm"
          onClick={() => setTodas(!todas)}
        >
          {todas ? 'Ocultar todas las gráficas' : 'Mostrar todas las gráficas'}
        </button>
      </header>
      <Selector
        etiqueta="Agregar examen al paciente"
        value=""
        onChange={(e) => e.target.value && elegir.mutate([...ids, e.target.value])}
      >
        <option value="">Elegir…</option>
        {disponibles.map((e) => (
          <option key={e.id} value={e.id}>
            {e.nombre}
          </option>
        ))}
      </Selector>
      {elegidos.length === 0 && (
        <p className="text-sm text-secundario">
          Elige los exámenes que se le piden a este paciente.
        </p>
      )}
      {elegidos.map((e) => (
        <div key={`${e.id}-${todas}`}>
          <TarjetaExamen examen={e} pacienteId={pacienteId} consultaId={consultaId} todas={todas} />
          <button
            type="button"
            className="mt-1 text-xs text-error"
            onClick={() => elegir.mutate(ids.filter((i) => i !== e.id))}
          >
            Quitar del paciente
          </button>
        </div>
      ))}
    </section>
  )
}
