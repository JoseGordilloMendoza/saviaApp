import { useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/cliente'
import { Campo } from '@/componentes/Campo'
import { mensajeDe } from '@/componentes/errores'
import { formatearNumero } from '@/componentes/formato'
import { aNumero } from '@/modulos/consulta/clinicos/ModuloAutoguardado'
import { Selector } from '@/modulos/consulta/clinicos/ui'
import { DetalleAlimento } from './DetalleAlimento'
import type { Alimento, GrupoAlimento, Pagina } from './tipos'
import { TituloVista, Vista } from '@/componentes/Vista'
import { Plus } from 'lucide-react'
import { PanelLateral } from '@/componentes/PanelLateral'
import { Button } from '@/components/ui/button'

const POR_PAGINA = 50

const NUTRIENTES: { clave: keyof Alimento; etiqueta: string }[] = [
  { clave: 'energia_kcal', etiqueta: 'Energía (kcal)' },
  { clave: 'proteinas_g', etiqueta: 'Proteínas (g)' },
  { clave: 'carbohidratos_g', etiqueta: 'Carbohidratos (g)' },
  { clave: 'grasas_g', etiqueta: 'Grasas (g)' },
  { clave: 'fibra_g', etiqueta: 'Fibra (g)' },
]

const valor = (v: unknown) => (typeof v === 'number' ? formatearNumero(v, 1) : 'No disponible')

function FactorPropio({ a, alCambiar }: { a: Alimento; alCambiar: () => void }) {
  const [texto, setTexto] = useState(a.factor_correccion_propio?.toString() ?? '')
  const [error, setError] = useState<string | null>(null)
  const poner = useMutation({
    mutationFn: () =>
      api.put(`alimentos/${a.id}/factor-propio/`, { factor_correccion: aNumero(texto) }),
    onSuccess: alCambiar,
    onError: (e) => setError(mensajeDe(e)),
  })
  const quitar = useMutation({
    mutationFn: () => api.eliminar(`alimentos/${a.id}/factor-propio/`),
    onSuccess: alCambiar,
  })
  return (
    <div className="mt-2 flex flex-wrap items-end gap-2">
      <Campo
        etiqueta="Mi factor de corrección"
        inputMode="decimal"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        error={error ?? undefined}
        className="w-36"
      />
      <button
        type="button"
        className="h-10 rounded-campo border border-linea px-3 text-sm"
        onClick={() => poner.mutate()}
      >
        Guardar mi factor
      </button>
      {a.factor_correccion_propio !== null && (
        <button
          type="button"
          className="h-10 px-2 text-sm text-error"
          onClick={() => quitar.mutate()}
        >
          Quitar
        </button>
      )}
    </div>
  )
}

function RendimientoPropio({ a, alCambiar }: { a: Alimento; alCambiar: () => void }) {
  const [texto, setTexto] = useState(a.porcentaje_rendimiento_propio?.toString() ?? '')
  const [error, setError] = useState<string | null>(null)
  const poner = useMutation({
    mutationFn: () => api.put(`alimentos/${a.id}/rendimiento-propio/`, {
      porcentaje_rendimiento: aNumero(texto),
    }),
    onSuccess: () => { setError(null); alCambiar() },
    onError: (e) => setError(mensajeDe(e)),
  })
  const quitar = useMutation({
    mutationFn: () => api.eliminar(`alimentos/${a.id}/rendimiento-propio/`),
    onSuccess: () => { setTexto(''); setError(null); alCambiar() },
    onError: (e) => setError(mensajeDe(e)),
  })
  return (
    <div className="flex flex-wrap items-end gap-2">
      <Campo etiqueta="Mi rendimiento (%)" inputMode="decimal" value={texto}
        onChange={(e) => setTexto(e.target.value)} error={error ?? undefined} className="w-40" />
      <button type="button" className="h-10 rounded-campo border border-linea px-3 text-sm"
        disabled={poner.isPending} onClick={() => {
          const valor = aNumero(texto)
          if (valor === null || !Number.isFinite(valor) || valor <= 0 || valor > 100) {
            setError('Indica un porcentaje mayor que 0 y hasta 100.')
            return
          }
          setError(null)
          poner.mutate()
        }}>Guardar mi rendimiento</button>
      {a.porcentaje_rendimiento_propio != null && (
        <button type="button" className="h-10 px-2 text-sm text-error"
          disabled={quitar.isPending} onClick={() => quitar.mutate()}>Quitar rendimiento</button>
      )}
    </div>
  )
}

export default function Alimentos() {
  const cliente = useQueryClient()
  const [q, setQ] = useState('')
  const [estado, setEstado] = useState('')
  const [origen, setOrigen] = useState('')
  const [grupo, setGrupo] = useState('')
  const [pagina, setPagina] = useState(1)
  const [panel, setPanel] = useState(false)
  const [seleccionado, setSeleccionado] = useState<string | null>(null)
  const [nuevo, setNuevo] = useState<Record<string, string>>({ nombre: '', estado: 'crudo' })
  const [error, setError] = useState<string | null>(null)
  const grupos = useQuery({
    queryKey: ['alimentos-grupos'],
    queryFn: () => api.get<GrupoAlimento[]>('alimentos/grupos/'),
  })
  const lista = useQuery({
    queryKey: ['alimentos', q, estado, origen, grupo, pagina],
    queryFn: () =>
      api.get<Pagina<Alimento>>('alimentos/', {
        consulta: { q, estado, origen, grupo, page: pagina, page_size: POR_PAGINA },
      }),
    placeholderData: keepPreviousData,
  })
  // Al cambiar un filtro se vuelve a la primera página.
  const filtrar = (poner: (valor: string) => void) => (valor: string) => {
    poner(valor)
    setPagina(1)
    setSeleccionado(null)
  }
  const total = lista.data?.count ?? 0
  const alimentoSeleccionado = lista.data?.results.find((fila) => fila.id === seleccionado)
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA))
  const desde = total === 0 ? 0 : (pagina - 1) * POR_PAGINA + 1
  const hasta = Math.min(total, pagina * POR_PAGINA)
  const refrescar = () => void cliente.invalidateQueries({ queryKey: ['alimentos'] })
  const crear = useMutation({
    mutationFn: () => {
      const cuerpo: Record<string, unknown> = {
        nombre: nuevo.nombre,
        estado: nuevo.estado,
        grupo: nuevo.grupo ?? '',
      }
      for (const n of NUTRIENTES) cuerpo[n.clave] = aNumero(nuevo[n.clave] ?? '')
      cuerpo.porcentaje_rendimiento = aNumero(nuevo.porcentaje_rendimiento ?? '')
      cuerpo.factor_correccion = aNumero(nuevo.factor_correccion ?? '')
      return api.post('alimentos/', cuerpo)
    },
    onSuccess: () => {
      setNuevo({ nombre: '', estado: 'crudo' })
      setError(null)
      setPanel(false)
      refrescar()
    },
    onError: (e) => setError(mensajeDe(e)),
  })
  const quitar = useMutation({
    mutationFn: (id: string) => api.eliminar(`alimentos/${id}/`),
    onSuccess: () => {
      setSeleccionado(null)
      refrescar()
    },
    onError: (e) => setError(mensajeDe(e)),
  })

  return (
    <Vista>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TituloVista>Base de datos · Alimentos</TituloVista>
        <Button onClick={() => setPanel(true)}>
          <Plus aria-hidden /> Agregar alimento
        </Button>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <Campo
          etiqueta="Buscar"
          value={q}
          onChange={(e) => filtrar(setQ)(e.target.value)}
          placeholder="Nombre del alimento"
        />
        <Selector
          etiqueta="Filtrar por grupo"
          value={grupo}
          onChange={(e) => filtrar(setGrupo)(e.target.value)}
        >
          <option value="">Todos</option>
          {grupos.data?.map((g) => (
            <option key={g.grupo} value={g.grupo}>
              {g.grupo} ({g.total})
            </option>
          ))}
        </Selector>
        <Selector
          etiqueta="Estado"
          value={estado}
          onChange={(e) => filtrar(setEstado)(e.target.value)}
        >
          <option value="">Todos</option>
          <option value="crudo">Crudo</option>
          <option value="cocido">Cocido</option>
        </Selector>
        <Selector
          etiqueta="Origen"
          value={origen}
          onChange={(e) => filtrar(setOrigen)(e.target.value)}
        >
          <option value="">Todos</option>
          <option value="comun">Base común</option>
          <option value="propio">Propios</option>
        </Selector>
      </div>
      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
      {lista.isPending && <p role="status">Cargando…</p>}
      {lista.data?.results.length === 0 && (
        <p className="text-sm text-secundario">No hay alimentos con esos filtros.</p>
      )}
      {total > 0 && (
        <p className="text-sm text-secundario" aria-live="polite">
          Mostrando {formatearNumero(desde, 0)}–{formatearNumero(hasta, 0)} de{' '}
          {formatearNumero(total, 0)} alimentos
        </p>
      )}
      {!!lista.data?.results.length && (
        <div className="overflow-x-auto rounded-tarjeta border border-linea bg-white">
          <table aria-label="Alimentos" className="w-full text-left text-sm">
            <thead className="bg-salvia/60 text-xs text-secundario">
              <tr>
                <th scope="col" className="p-3">Alimento</th>
                <th scope="col" className="p-3">Estado / origen</th>
                {NUTRIENTES.map((n) => <th scope="col" key={n.clave} className="p-3">{n.etiqueta}</th>)}
              </tr>
            </thead>
            <tbody>
              {lista.data.results.map((a) => (
                <tr key={a.id} className="border-t border-linea">
                  <th scope="row" className="p-3 font-medium">
                    <button type="button" className="text-bosque underline-offset-2 hover:underline"
                      onClick={() => setSeleccionado(a.id)}>{a.nombre}</button>
                  </th>
                  <td className="p-3">{a.estado === 'crudo' ? 'Crudo' : 'Cocido'} · {a.origen === 'comun' ? 'Base común' : 'Propio'}</td>
                  {NUTRIENTES.map((n) => (
                    <td key={n.clave} className="p-3">{valor(a[n.clave])}
                      {n.clave === 'carbohidratos_g' && a.carbohidratos_aproximados && <span>(aprox.)</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {alimentoSeleccionado && (() => {
        const a = alimentoSeleccionado
        return (
          <PanelLateral abierto titulo={a.nombre} alCerrar={() => setSeleccionado(null)}>
            <div className="flex flex-col gap-3 text-sm">
              <p>{a.estado === 'crudo' ? 'Crudo' : 'Cocido'} · {a.origen === 'comun' ? 'Base común' : 'Propio'}</p>
              <dl className="grid grid-cols-2 gap-2">
                {NUTRIENTES.map((n) => <div key={n.clave}><dt className="text-secundario">{n.etiqueta}</dt><dd>{valor(a[n.clave])}</dd></div>)}
              </dl>
              {a.carbohidratos_aproximados && <p>Carbohidratos aproximados: la fuente solo trae los carbohidratos totales (incluyen la fibra) de este alimento.</p>}
              <p>Rendimiento: {(a.porcentaje_rendimiento_propio ?? a.porcentaje_rendimiento) == null ? 'sin dato' : `${formatearNumero((a.porcentaje_rendimiento_propio ?? a.porcentaje_rendimiento)!, 1)} %`}
                {a.porcentaje_rendimiento_propio != null && ' (el tuyo)'}
                {' · '}Factor de corrección: {a.factor_correccion_propio ?? a.factor_correccion ?? 'sin factor'}
                {a.factor_correccion_propio !== null && ' (el tuyo)'}</p>
              {a.origen === 'comun' && <FactorPropio key={a.id} a={a} alCambiar={refrescar} />}
              {a.origen === 'comun' && <RendimientoPropio key={a.id} a={a} alCambiar={refrescar} />}
              <DetalleAlimento a={a} />
              {a.origen === 'propio' && <button type="button" className="self-start text-error"
                disabled={quitar.isPending} onClick={() => quitar.mutate(a.id)}>Quitar alimento</button>}
              {error && <p role="alert" className="text-error">{error}</p>}
            </div>
          </PanelLateral>
        )
      })()}
      {paginas > 1 && (
        <nav aria-label="Páginas de alimentos" className="flex items-center justify-center gap-3">
          <button
            type="button"
            className="h-10 rounded-campo border border-linea px-3 text-sm disabled:opacity-50"
            disabled={pagina <= 1}
            onClick={() => setPagina(pagina - 1)}
          >
            Anterior
          </button>
          <span className="text-sm">
            Página {pagina} de {formatearNumero(paginas, 0)}
          </span>
          <button
            type="button"
            className="h-10 rounded-campo border border-linea px-3 text-sm disabled:opacity-50"
            disabled={pagina >= paginas}
            onClick={() => setPagina(pagina + 1)}
          >
            Siguiente
          </button>
        </nav>
      )}
      <p className="text-xs text-secundario">
        Los alimentos de la base común provienen de la Tabla Peruana de Composición de Alimentos
        2023 (INS/CENAN) y sus medidas caseras de la TAFERA 2016 (INS).
      </p>
      <PanelLateral
        abierto={panel}
        titulo="Agregar un alimento propio"
        alCerrar={() => setPanel(false)}
      >
        <form
          className="grid gap-3 @xl:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault()
            crear.mutate()
          }}
        >
          <Campo
            etiqueta="Nombre"
            value={nuevo.nombre}
            onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })}
          />
          <Selector
            etiqueta="Estado"
            value={nuevo.estado}
            onChange={(e) => setNuevo({ ...nuevo, estado: e.target.value })}
          >
            <option value="crudo">Crudo</option>
            <option value="cocido">Cocido</option>
          </Selector>
          <Campo
            etiqueta="Grupo"
            value={nuevo.grupo ?? ''}
            onChange={(e) => setNuevo({ ...nuevo, grupo: e.target.value })}
          />
          {NUTRIENTES.map((n) => (
            <Campo
              key={n.clave}
              etiqueta={`${n.etiqueta} por 100 g`}
              inputMode="decimal"
              value={nuevo[n.clave] ?? ''}
              onChange={(e) => setNuevo({ ...nuevo, [n.clave]: e.target.value })}
            />
          ))}
          <Campo
            etiqueta="Rendimiento (%)"
            inputMode="decimal"
            value={nuevo.porcentaje_rendimiento ?? ''}
            onChange={(e) => setNuevo({ ...nuevo, porcentaje_rendimiento: e.target.value })}
          />
          <Campo
            etiqueta="Factor de corrección"
            inputMode="decimal"
            value={nuevo.factor_correccion ?? ''}
            onChange={(e) => setNuevo({ ...nuevo, factor_correccion: e.target.value })}
          />
          <Button
            type="submit"
            disabled={crear.isPending}
            className="justify-self-start @xl:col-span-2"
          >
            Guardar alimento
          </Button>
        </form>
      </PanelLateral>
    </Vista>
  )
}
