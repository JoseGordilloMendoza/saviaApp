import { useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/cliente'
import { Campo } from '@/componentes/Campo'
import { mensajeDe } from '@/componentes/errores'
import { formatearNumero } from '@/componentes/formato'
import { aNumero } from '@/modulos/consulta/clinicos/ModuloAutoguardado'
import { Selector, Tarjeta } from '@/modulos/consulta/clinicos/ui'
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

export default function Alimentos() {
  const cliente = useQueryClient()
  const [q, setQ] = useState('')
  const [estado, setEstado] = useState('')
  const [origen, setOrigen] = useState('')
  const [grupo, setGrupo] = useState('')
  const [pagina, setPagina] = useState(1)
  const [panel, setPanel] = useState(false)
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
  }
  const total = lista.data?.count ?? 0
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
    onSuccess: refrescar,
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
      <ul className="flex flex-col gap-3">
        {lista.data?.results.map((a) => (
          <li key={a.id}>
            <Tarjeta>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold">{a.nombre}</h2>
                <span className="rounded-pildora bg-crema px-2 text-xs">
                  {a.estado === 'crudo' ? 'Crudo' : 'Cocido'}
                </span>
                <span className="text-xs text-secundario">
                  {a.origen === 'comun' ? 'Base común' : 'Propio'}
                </span>
                {a.origen === 'propio' && (
                  <button
                    type="button"
                    className="ml-auto text-sm text-error"
                    onClick={() => quitar.mutate(a.id)}
                  >
                    Quitar
                  </button>
                )}
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-5">
                {NUTRIENTES.map((n) => (
                  <div key={n.clave}>
                    <dt className="text-xs text-secundario">{n.etiqueta}</dt>
                    <dd>
                      {valor(a[n.clave])}
                      {n.clave === 'carbohidratos_g' && a.carbohidratos_aproximados && (
                        <span
                          className="ml-1 text-xs text-secundario"
                          title="La fuente solo trae los carbohidratos totales de este alimento: el valor es aproximado."
                        >
                          (aprox.)
                        </span>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
              {a.carbohidratos_aproximados && (
                <p className="mt-1 text-xs text-secundario">
                  Carbohidratos aproximados: la fuente solo trae los carbohidratos totales (incluyen
                  la fibra) de este alimento.
                </p>
              )}
              <p className="mt-1 text-xs text-secundario">
                Rendimiento:{' '}
                {a.porcentaje_rendimiento === null
                  ? 'sin dato'
                  : `${formatearNumero(a.porcentaje_rendimiento, 0)} %`}{' '}
                · Factor de corrección:{' '}
                {a.factor_correccion_propio ?? a.factor_correccion ?? 'sin factor'}
                {a.factor_correccion_propio !== null && ' (el tuyo)'}
              </p>
              {a.origen === 'comun' && <FactorPropio a={a} alCambiar={refrescar} />}
              <DetalleAlimento a={a} />
            </Tarjeta>
          </li>
        ))}
      </ul>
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
