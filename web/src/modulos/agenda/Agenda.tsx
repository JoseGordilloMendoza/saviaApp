import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { api } from '@/api/cliente'
import { Campo } from '@/componentes/Campo'
import { mensajeDe } from '@/componentes/errores'
import { PanelLateral } from '@/componentes/PanelLateral'
import { Button } from '@/components/ui/button'
import { Selector, filas } from '../consulta/clinicos/ui'
import { TituloVista, Vista } from '@/componentes/Vista'
import { diaEnLima } from '@/modulos/inicio/citasDia'
import type { Cita } from './citas'
import { CuadriculaAgenda } from './CuadriculaAgenda'

interface PacienteFila {
  id: string
  nombre_completo: string
}

const aTexto = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const deTexto = (t: string) => {
  const [a, m, d] = t.split('-').map(Number)
  return new Date(a, m - 1, d)
}
const sumarDias = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const lunesDe = (d: Date) => sumarDias(d, -((d.getDay() + 6) % 7))
const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-PE', {
    timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit', hour12: false,
  })

async function listarCitas(desde: string, hasta: string): Promise<Cita[]> {
  const todas: Cita[] = []
  let pagina = '1'
  const visitadas = new Set<string>()
  let siguiente: string | null | undefined
  do {
    if (visitadas.has(pagina)) throw new Error('La paginación de citas no es válida.')
    visitadas.add(pagina)
    const respuesta = await api.get<{ results: Cita[]; next?: string | null }>(
      `citas/?desde=${desde}&hasta=${hasta}&page_size=100&page=${pagina}`,
    )
    todas.push(...respuesta.results)
    siguiente = respuesta.next
    pagina = siguiente ? new URL(siguiente, 'http://localhost').searchParams.get('page') ?? '' : ''
  } while (pagina)
  return todas
}

export default function Agenda() {
  const [params] = useSearchParams()
  const cliente = useQueryClient()
  // Si se llega desde un expediente (?paciente=…), el panel de nueva cita se abre solo.
  const [panel, setPanel] = useState(() => params.has('paciente'))
  const [vista, setVista] = useState<'semana' | 'dia'>('semana')
  const [ancla, setAncla] = useState(() => diaEnLima())
  const [paciente, setPaciente] = useState(params.get('paciente') ?? '')
  const [fecha, setFecha] = useState(() => diaEnLima())
  const [inicio, setInicio] = useState('09:00')
  const [duracion, setDuracion] = useState('30')
  const [nota, setNota] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<Cita[] | null>(null)

  const primero = vista === 'semana' ? lunesDe(deTexto(ancla)) : deTexto(ancla)
  const dias = Array.from({ length: vista === 'semana' ? 7 : 1 }, (_, i) => sumarDias(primero, i))
  const desde = aTexto(dias[0])
  const hasta = aTexto(dias[dias.length - 1])

  const citas = useQuery({
    queryKey: ['citas', desde, hasta],
    queryFn: () => listarCitas(desde, hasta),
  })
  const pacientes = useQuery({
    queryKey: ['pacientes-agenda'],
    queryFn: () => api.get<{ results: PacienteFila[] }>('pacientes/?page_size=100'),
  })
  const lista = citas.data ?? []

  const nueva = useMemo(() => {
    const ini = new Date(`${fecha}T${inicio}:00-05:00`)
    const fin = new Date(ini.getTime() + (Number(duracion) || 0) * 60000)
    return { ini, fin }
  }, [fecha, inicio, duracion])

  const refrescar = () => cliente.invalidateQueries({ queryKey: ['citas'] })
  const guardar = useMutation({
    mutationFn: () =>
      api.post<Cita>('citas/', {
        paciente,
        inicio: nueva.ini.toISOString(),
        fin: nueva.fin.toISOString(),
        nota,
      }),
    onSuccess: () => {
      setAviso(null)
      setError(null)
      setNota('')
      setPanel(false)
      refrescar()
    },
    onError: (e) => setError(mensajeDe(e)),
  })
  const quitar = useMutation({
    mutationFn: (id: string) => api.eliminar(`citas/${id}/`),
    onSuccess: refrescar,
    onError: (e) => setError(mensajeDe(e)),
  })

  /** Avisa del cruce ANTES de guardar; guardar igual sigue permitido. */
  const intentar = () => {
    setError(null)
    if (!paciente) return setError('Elige un paciente.')
    if (!(nueva.fin > nueva.ini)) return setError('La duración debe ser mayor que cero.')
    const cruces = lista.filter(
      (c) => new Date(c.inicio) < nueva.fin && new Date(c.fin) > nueva.ini,
    )
    if (cruces.length > 0) return setAviso(cruces)
    guardar.mutate()
  }

  return (
    <Vista ancho="completa" aria-labelledby="titulo-agenda">
      <header className="flex flex-wrap items-center gap-3">
        <TituloVista id="titulo-agenda">Agenda</TituloVista>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-label="Anterior"
            className="rounded-campo p-2 hover:bg-crema"
            onClick={() =>
              setAncla(aTexto(sumarDias(deTexto(ancla), vista === 'semana' ? -7 : -1)))
            }
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            className="rounded-campo px-3 py-1.5 text-sm hover:bg-crema"
            onClick={() => setAncla(diaEnLima())}
          >
            Hoy
          </button>
          <button
            type="button"
            aria-label="Siguiente"
            className="rounded-campo p-2 hover:bg-crema"
            onClick={() => setAncla(aTexto(sumarDias(deTexto(ancla), vista === 'semana' ? 7 : 1)))}
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
          <Campo
            etiqueta="Ir a la fecha"
            type="date"
            value={ancla}
            onChange={(e) => e.target.value && setAncla(e.target.value)}
          />
          <Selector
            etiqueta="Vista"
            value={vista}
            onChange={(e) => setVista(e.target.value as 'semana' | 'dia')}
          >
            <option value="semana">Semana</option>
            <option value="dia">Día</option>
          </Selector>
          <Button onClick={() => { setFecha(ancla); setPanel(true) }}>
            <Plus aria-hidden /> Nueva cita
          </Button>
        </div>
      </header>

      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
      {citas.error && (
        <p role="alert" className="text-sm text-error">
          {mensajeDe(citas.error)}
        </p>
      )}

      {citas.isPending ? (
        <p role="status" className="text-secundario">Cargando citas…</p>
      ) : !citas.error && (
        <>
          {lista.length === 0 && <p className="text-sm text-secundario">Sin citas en este período.</p>}
          <CuadriculaAgenda dias={dias} citas={lista} quitar={(id) => quitar.mutate(id)} />
        </>
      )}

      <PanelLateral abierto={panel} titulo="Nueva cita" alCerrar={() => setPanel(false)}>
        <div className="grid gap-3 @xl:grid-cols-2">
          <Selector
            etiqueta="Paciente"
            value={paciente}
            onChange={(e) => setPaciente(e.target.value)}
          >
            <option value="">Elegir…</option>
            {filas(pacientes.data).map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre_completo}
              </option>
            ))}
          </Selector>
          <Campo
            etiqueta="Fecha"
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
          />
          <Campo
            etiqueta="Hora"
            type="time"
            value={inicio}
            onChange={(e) => setInicio(e.target.value)}
          />
          <Campo
            etiqueta="Duración (min)"
            inputMode="numeric"
            value={duracion}
            onChange={(e) => setDuracion(e.target.value)}
          />
          <Campo etiqueta="Nota" value={nota} onChange={(e) => setNota(e.target.value)} />
        </div>
        {aviso && (
          <div role="alert" className="mt-3 rounded-campo bg-crema p-3 text-sm">
            <p className="font-medium text-tinta">Esta hora se cruza con otra cita:</p>
            <ul className="list-disc pl-5">
              {aviso.map((c) => (
                <li key={c.id}>
                  {c.paciente_nombre}, {hora(c.inicio)}–{hora(c.fin)}
                </li>
              ))}
            </ul>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                className="rounded-campo bg-verde px-3 py-1.5 text-white"
                onClick={() => guardar.mutate()}
              >
                Guardar de todos modos
              </button>
              <button
                type="button"
                className="rounded-campo px-3 py-1.5 hover:bg-white"
                onClick={() => setAviso(null)}
              >
                Cambiar la hora
              </button>
            </div>
          </div>
        )}
        {!aviso && (
          <Button type="button" disabled={guardar.isPending} className="mt-4" onClick={intentar}>
            Guardar cita
          </Button>
        )}
      </PanelLateral>
    </Vista>
  )
}
