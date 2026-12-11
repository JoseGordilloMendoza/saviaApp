import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/cliente'
import { Campo } from '@/componentes/Campo'
import { mensajeDe } from '@/componentes/errores'
import { formatearNumero } from '@/componentes/formato'
import { aNumero } from '@/modulos/consulta/clinicos/ModuloAutoguardado'
import { Selector, Tarjeta } from '@/modulos/consulta/clinicos/ui'
import type { Alimento, Pagina } from './tipos'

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
  const [nuevo, setNuevo] = useState<Record<string, string>>({ nombre: '', estado: 'crudo' })
  const [error, setError] = useState<string | null>(null)
  const lista = useQuery({
    queryKey: ['alimentos', q, estado, origen],
    queryFn: () =>
      api.get<Pagina<Alimento>>('alimentos/', { consulta: { q, estado, origen, page_size: 50 } }),
  })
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
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold text-bosque">Base de datos · Alimentos</h1>
      <div className="flex flex-wrap items-end gap-3">
        <Campo
          etiqueta="Buscar"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Nombre del alimento"
        />
        <Selector etiqueta="Estado" value={estado} onChange={(e) => setEstado(e.target.value)}>
          <option value="">Todos</option>
          <option value="crudo">Crudo</option>
          <option value="cocido">Cocido</option>
        </Selector>
        <Selector etiqueta="Origen" value={origen} onChange={(e) => setOrigen(e.target.value)}>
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
                    <dd>{valor(a[n.clave])}</dd>
                  </div>
                ))}
              </dl>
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
            </Tarjeta>
          </li>
        ))}
      </ul>
      <Tarjeta titulo="Agregar un alimento propio">
        <form
          className="grid gap-3 sm:grid-cols-3"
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
          <button
            type="submit"
            className="h-10 self-end rounded-campo bg-bosque px-3 text-sm text-white"
            disabled={crear.isPending}
          >
            Agregar alimento
          </button>
        </form>
      </Tarjeta>
    </section>
  )
}
