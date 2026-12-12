import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Printer } from 'lucide-react'
import { api } from '@/api/cliente'
import { Campo } from '@/componentes/Campo'
import { mensajeDe } from '@/componentes/errores'
import { formatearNumero } from '@/componentes/formato'
import { cn } from '@/lib/utils'
import { Provisional } from '../clinicos/ModuloAutoguardado'
import { useConsulta } from '../clinicos/useConsulta'
import { Selector, Tarjeta, filas } from '../clinicos/ui'
import { HojaImpresion, type DatosImpresion } from './HojaImpresion'
import type {
  Adecuacion,
  Cantidad,
  ColorSemaforo,
  ComidaPlan,
  ConfiguracionSemaforo,
  ItemPlan,
  Plan,
  PlanResumen,
} from './tipos'

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
const TIEMPOS = ['Desayuno', 'Media mañana', 'Almuerzo', 'Media tarde', 'Cena']

// El color nunca va solo: cada nivel lleva su texto (accesibilidad).
const SEMAFORO: Record<ColorSemaforo, { texto: string; clase: string }> = {
  gris: { texto: 'Muy bajo', clase: 'bg-gray-200 text-gray-900' },
  amarillo: { texto: 'Bajo', clase: 'bg-yellow-200 text-yellow-950' },
  verde: { texto: 'Adecuado', clase: 'bg-green-200 text-green-950' },
  rojo_suave: { texto: 'Alto', clase: 'bg-red-200 text-red-950' },
  rojo_intenso: { texto: 'Muy alto', clase: 'bg-red-700 text-white' },
}
const NUTRIENTES: [string, string][] = [
  ['energia_kcal', 'Energía'],
  ['proteinas_g', 'Proteínas'],
  ['carbohidratos_g', 'Carbohidratos'],
  ['grasas_g', 'Grasas'],
]

const g = (c: Cantidad | undefined) =>
  !c || c.valor === null
    ? c && 'motivo' in c && c.motivo === 'sin_factor'
      ? 'sin factor'
      : '—'
    : `${formatearNumero(c.valor)} g`

function Etiqueta({ a }: { a: Adecuacion | undefined }) {
  if (!a || !('color' in a)) return <span className="text-secundario">sin requerimiento</span>
  const nivel = SEMAFORO[a.color]
  return (
    <span className={cn('rounded-pildora px-2 py-0.5 text-xs font-medium', nivel.clase)}>
      {formatearNumero(a.valor)} % · {nivel.texto}
    </span>
  )
}

export function PlanAlimentacionPantalla() {
  const { consultaId } = useConsulta()
  const cliente = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  const [dia, setDia] = useState(1)
  const planes = useQuery({
    queryKey: ['planes', consultaId],
    queryFn: () => api.get<PlanResumen[]>(`consultas/${consultaId}/planes/`),
  })
  const lista = filas(planes.data)
  const actual = lista.at(-1)
  const plan = useQuery({
    queryKey: ['plan', actual?.id],
    queryFn: () => api.get<Plan>(`planes/${actual!.id}/`),
    enabled: !!actual,
  })
  // Cuelga de la clave ['plan']: se vuelve a pedir cada vez que cambia el plan
  const hoja = useQuery({
    queryKey: ['plan', actual?.id, 'impresion'],
    queryFn: () => api.get<DatosImpresion>(`planes/${actual!.id}/impresion/`),
    enabled: !!actual,
  })
  const refrescar = () => {
    void cliente.invalidateQueries({ queryKey: ['planes', consultaId] })
    void cliente.invalidateQueries({ queryKey: ['plan'] })
  }
  const accion = useMutation({
    mutationFn: (p: { ruta: string; cuerpo?: object }) => api.post(p.ruta, p.cuerpo ?? {}),
    onSuccess: () => {
      setError(null)
      refrescar()
    },
    onError: (e) => setError(mensajeDe(e)),
  })

  if (planes.isPending)
    return (
      <p role="status" className="p-6 text-secundario">
        Cargando…
      </p>
    )
  const datos = plan.data
  const editable = datos?.estado === 'borrador'
  return (
    <section aria-labelledby="titulo-plan" className="flex flex-col gap-5 p-6">
      <header className="flex flex-wrap items-center gap-3 print:hidden">
        <h2 id="titulo-plan" className="text-xl font-semibold text-bosque">
          4.3 Plan de alimentación
        </h2>
        <Provisional duda="P-08">Alimentos de demostración</Provisional>
        {datos && (
          <span className="text-sm text-secundario">
            Versión {datos.numero_version} · {datos.estado}
          </span>
        )}
        <div className="ml-auto flex gap-2">
          {datos && (
            <button
              type="button"
              className="inline-flex h-10 items-center gap-1 rounded-campo border border-linea px-3 text-sm disabled:opacity-50"
              disabled={!hoja.data}
              onClick={() => window.print()}
            >
              <Printer aria-hidden className="size-4" /> Imprimir A4
            </button>
          )}
          {editable && (
            <button
              type="button"
              className="h-10 rounded-campo bg-bosque px-3 text-sm text-white"
              onClick={() => accion.mutate({ ruta: `planes/${datos.id}/publicar/` })}
            >
              Publicar para el paciente
            </button>
          )}
          {datos && !editable && (
            <button
              type="button"
              className="h-10 rounded-campo bg-bosque px-3 text-sm text-white"
              onClick={() => accion.mutate({ ruta: `planes/${datos.id}/nueva-version/` })}
            >
              Crear versión nueva
            </button>
          )}
        </div>
      </header>
      {error && (
        <p role="alert" className="text-sm text-error print:hidden">
          {error}
        </p>
      )}
      {!actual && (
        <Tarjeta>
          <p className="mb-3 text-sm text-secundario">Esta consulta todavía no tiene un plan.</p>
          <button
            type="button"
            className="h-10 rounded-campo bg-bosque px-3 text-sm text-white"
            onClick={() => accion.mutate({ ruta: `consultas/${consultaId}/planes/` })}
          >
            Crear plan
          </button>
        </Tarjeta>
      )}
      {datos && (
        <>
          <nav aria-label="Días" className="flex flex-wrap gap-2 print:hidden">
            {DIAS.map((nombre, i) => (
              <button
                key={nombre}
                type="button"
                aria-pressed={dia === i + 1}
                className={cn(
                  'h-9 rounded-pildora border border-linea px-3 text-sm',
                  dia === i + 1 && 'bg-bosque text-white',
                )}
                onClick={() => setDia(i + 1)}
              >
                {nombre}
              </button>
            ))}
          </nav>
          <ResumenDia plan={datos} dia={dia} />
          <Dia key={dia} plan={datos} dia={dia} editable={editable} alCambiar={refrescar} />
          <Semaforo />
        </>
      )}
      {hoja.data && <HojaImpresion datos={hoja.data} />}
    </section>
  )
}

function ResumenDia({ plan, dia }: { plan: Plan; dia: number }) {
  const resumen = plan.por_dia.find((d) => d.dia === dia)
  return (
    <Tarjeta titulo={`${DIAS[dia - 1]}: adecuación frente al requerimiento`}>
      {!resumen ? (
        <p className="text-sm text-secundario">Este día no tiene comidas todavía.</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {NUTRIENTES.map(([clave, nombre]) => (
            <li key={clave} className="flex flex-col gap-1 text-sm">
              <span className="font-medium">{nombre}</span>
              <span>
                {resumen.total[clave] == null ? '—' : formatearNumero(resumen.total[clave])}
              </span>
              <Etiqueta a={resumen.adecuacion[clave]} />
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-secundario">
        Verde: 90 a 110 %. Límites propios: bajo {plan.limites_semaforo.inferior} %, alto{' '}
        {plan.limites_semaforo.superior} %.
      </p>
    </Tarjeta>
  )
}

function Dia({
  plan,
  dia,
  editable,
  alCambiar,
}: {
  plan: Plan
  dia: number
  editable: boolean
  alCambiar: () => void
}) {
  const [tiempo, setTiempo] = useState(TIEMPOS[0])
  const [error, setError] = useState<string | null>(null)
  const comidas = plan.comidas.filter((c) => c.dia === dia)
  const crear = useMutation({
    mutationFn: () =>
      api.post(`planes/${plan.id}/comidas/`, { dia, tiempo_comida: tiempo, orden: comidas.length }),
    onSuccess: alCambiar,
    onError: (e) => setError(mensajeDe(e)),
  })
  return (
    <div className="flex flex-col gap-4">
      {comidas.map((c) => (
        <Comida key={c.id} comida={c} editable={editable} alCambiar={alCambiar} />
      ))}
      {editable && (
        <div className="flex items-end gap-2 print:hidden">
          <Selector
            etiqueta="Nueva comida"
            value={tiempo}
            onChange={(e) => setTiempo(e.target.value)}
          >
            {TIEMPOS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Selector>
          <button
            type="button"
            className="h-10 rounded-campo border border-linea px-3 text-sm"
            onClick={() => crear.mutate()}
          >
            Agregar comida
          </button>
          {error && (
            <p role="alert" className="text-sm text-error">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function Comida({
  comida,
  editable,
  alCambiar,
}: {
  comida: ComidaPlan
  editable: boolean
  alCambiar: () => void
}) {
  const [texto, setTexto] = useState('')
  const [gramos, setGramos] = useState('')
  const [error, setError] = useState<string | null>(null)
  const buscar = useQuery({
    queryKey: ['alimentos-busqueda', texto],
    queryFn: () =>
      api.get<{ results: { id: string; nombre: string; estado: string }[] }>(
        `alimentos/?q=${encodeURIComponent(texto)}&page_size=8`,
      ),
    enabled: editable && texto.trim().length >= 2,
  })
  const agregar = useMutation({
    mutationFn: (alimento: string) =>
      api.post(`comidas/${comida.id}/items/`, {
        tipo: 'alimento',
        alimento,
        cantidad_g: Number(gramos.replace(',', '.')),
      }),
    onSuccess: () => {
      setTexto('')
      setError(null)
      alCambiar()
    },
    onError: (e) => setError(mensajeDe(e)),
  })
  const quitar = useMutation({
    mutationFn: (id: string) => api.eliminar(`items/${id}/`),
    onSuccess: alCambiar,
    onError: (e) => setError(mensajeDe(e)),
  })
  const quitarComida = useMutation({
    mutationFn: () => api.eliminar(`comidas/${comida.id}/`),
    onSuccess: alCambiar,
    onError: (e) => setError(mensajeDe(e)),
  })
  return (
    <Tarjeta titulo={comida.tiempo_comida}>
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="text-secundario">
            <th scope="col">Alimento</th>
            <th scope="col">Neto</th>
            <th scope="col">Crudo</th>
            <th scope="col">Cocido</th>
            <th scope="col">Medida casera</th>
            <th scope="col">kcal</th>
            <th scope="col" className="print:hidden" />
          </tr>
        </thead>
        <tbody>
          {comida.items.map((it) => (
            <Fila key={it.id} item={it} editable={editable} quitar={() => quitar.mutate(it.id)} />
          ))}
        </tbody>
      </table>
      {editable && (
        <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-linea pt-3 print:hidden">
          <Campo
            etiqueta="Buscar alimento"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
          <Campo
            etiqueta="Peso neto (g)"
            inputMode="decimal"
            value={gramos}
            onChange={(e) => setGramos(e.target.value)}
          />
          <button
            type="button"
            className="h-10 px-2 text-sm text-error"
            onClick={() => quitarComida.mutate()}
          >
            Quitar comida
          </button>
          <ul className="flex w-full flex-wrap gap-2">
            {(buscar.data?.results ?? []).map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  className="h-9 rounded-pildora border border-linea px-3 text-sm disabled:opacity-50"
                  disabled={!gramos || agregar.isPending}
                  onClick={() => agregar.mutate(a.id)}
                >
                  {a.nombre} ({a.estado})
                </button>
              </li>
            ))}
          </ul>
          {error && (
            <p role="alert" className="w-full text-sm text-error">
              {error}
            </p>
          )}
        </div>
      )}
    </Tarjeta>
  )
}

function Fila({
  item,
  editable,
  quitar,
}: {
  item: ItemPlan
  editable: boolean
  quitar: () => void
}) {
  const medida = item.pesos.medida_casera
  return (
    <tr className="border-t border-linea align-top">
      <td className="py-1.5">{item.nombre}</td>
      <td>{g(item.pesos.neto)}</td>
      <td>{g(item.pesos.crudo)}</td>
      <td>{g(item.pesos.cocido)}</td>
      <td>
        {medida && 'medida' in medida
          ? `${formatearNumero(medida.cantidad)} ${medida.medida}`
          : 'sin medida'}
      </td>
      <td>
        {item.nutrientes.energia_kcal == null ? '—' : formatearNumero(item.nutrientes.energia_kcal)}
      </td>
      <td className="print:hidden">
        {editable && (
          <button type="button" className="text-error" onClick={quitar}>
            Quitar
          </button>
        )}
      </td>
    </tr>
  )
}

/** Configuración · Semáforo (FR-037): el verde (90-110 %) es fijo; el resto lo elige la nutricionista. */
function Semaforo() {
  const cliente = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  const config = useQuery({
    queryKey: ['semaforo'],
    queryFn: () => api.get<ConfiguracionSemaforo>('configuracion/semaforo/'),
  })
  const [inferior, setInferior] = useState<string | null>(null)
  const [superior, setSuperior] = useState<string | null>(null)
  const guardar = useMutation({
    mutationFn: () =>
      api.patch('configuracion/semaforo/', {
        version: config.data!.version,
        limite_inferior: Number(
          (inferior ?? config.data!.limite_inferior).toString().replace(',', '.'),
        ),
        limite_superior: Number(
          (superior ?? config.data!.limite_superior).toString().replace(',', '.'),
        ),
      }),
    onSuccess: () => {
      setError(null)
      setInferior(null)
      setSuperior(null)
      void cliente.invalidateQueries({ queryKey: ['semaforo'] })
      void cliente.invalidateQueries({ queryKey: ['plan'] })
    },
    onError: (e) => setError(mensajeDe(e)),
  })
  if (!config.data) return null
  return (
    <div className="print:hidden">
      <Tarjeta titulo="Configuración · Semáforo">
        <p className="mb-3 text-sm text-secundario">
          El verde va de 90 % a 110 % y no cambia. Los planes ya publicados conservan los límites
          con que se publicaron.
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <Campo
            etiqueta="Límite inferior (menor que 90 %)"
            inputMode="decimal"
            value={inferior ?? config.data.limite_inferior}
            onChange={(e) => setInferior(e.target.value)}
          />
          <Campo
            etiqueta="Límite superior (mayor que 110 %)"
            inputMode="decimal"
            value={superior ?? config.data.limite_superior}
            onChange={(e) => setSuperior(e.target.value)}
          />
          <button
            type="button"
            className="h-10 rounded-campo bg-bosque px-3 text-sm text-white"
            onClick={() => guardar.mutate()}
          >
            Guardar límites
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-2 text-sm text-error">
            {error}
          </p>
        )}
      </Tarjeta>
    </div>
  )
}
