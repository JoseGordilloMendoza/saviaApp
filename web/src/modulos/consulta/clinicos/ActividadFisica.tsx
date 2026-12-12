import { useId, useRef, useState } from 'react'
import { formatearFactor, formatearNumero } from '@/componentes/formato'
import { Campo } from '@/componentes/Campo'
import { Provisional } from './ModuloAutoguardado'
import { Selector, Tarjeta } from './ui'
import type { Actividad, EstiloVida } from './tipos'

/** Horas elegibles: de media en media hasta las 24 del día (FR-021). */
const HORAS = Array.from({ length: 48 }, (_, i) => (i + 1) / 2)

interface Props {
  valor: EstiloVida
  cambiar: (parcial: Partial<Omit<EstiloVida, 'version'>>) => void
}

/** La suma de horas, lo que falta o sobra y el factor los calcula la API. */
export function ActividadFisica({ valor, cambiar }: Props) {
  const calculo = valor.calculo
  return (
    <Tarjeta titulo="Actividad física">
      <div className="flex flex-col gap-3">
        <Selector
          etiqueta="Modo"
          value={valor.modo}
          onChange={(e) => cambiar({ modo: e.target.value as EstiloVida['modo'] })}
        >
          <option value="estandar">Estándar (un nivel)</option>
          <option value="especifico">Específico (horas por actividad)</option>
        </Selector>

        {valor.modo === 'estandar' ? (
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 text-sm font-medium text-tinta">Nivel de actividad</legend>
            {calculo?.niveles.map((n) => (
              <label
                key={n.nivel}
                className="flex items-baseline gap-2 rounded-campo px-2 py-1.5 text-sm text-tinta has-checked:bg-verde/10"
              >
                <input
                  type="radio"
                  name="nivel-actividad"
                  checked={valor.nivel === n.nivel}
                  onChange={() => cambiar({ nivel: n.nivel })}
                />
                <span>
                  <strong>{n.nombre}</strong>{' '}
                  <span className="text-secundario">({n.descripcion})</span>
                  {n.factor != null && <span> · factor {formatearFactor(n.factor)}</span>}
                </span>
              </label>
            ))}
            {valor.nivel && (
              <button
                type="button"
                className="self-start text-xs text-secundario underline"
                onClick={() => cambiar({ nivel: '' })}
              >
                Quitar el nivel elegido
              </button>
            )}
            <p className="text-sm text-secundario">
              Factor:{' '}
              {calculo?.factor?.valor != null
                ? formatearFactor(calculo.factor.valor)
                : 'sin calcular'}{' '}
              {calculo?.factor?.provisional && <Provisional duda={calculo.pendiente} />}
            </p>
          </fieldset>
        ) : (
          <>
            <ActividadesDelDia
              iniciales={valor.actividades}
              mets={calculo?.mets ?? []}
              alCambiar={(actividades) => cambiar({ actividades })}
            />
            {calculo && <BalanceDeHoras {...calculo} />}
          </>
        )}
      </div>
    </Tarjeta>
  )
}

function BalanceDeHoras({
  suma_horas,
  faltan_horas,
  sobran_horas,
}: NonNullable<EstiloVida['calculo']>) {
  return (
    <p role="status" className="text-sm text-secundario">
      Horas sumadas: <strong className="text-tinta">{formatearNumero(suma_horas, 1)}</strong> de 24.{' '}
      {faltan_horas > 0 && (
        <span className="text-error">Faltan {formatearNumero(faltan_horas, 1)} h.</span>
      )}
      {sobran_horas > 0 && (
        <span className="text-error">Sobran {formatearNumero(sobran_horas, 1)} h.</span>
      )}
      {faltan_horas === 0 && sobran_horas === 0 && 'El día está completo.'}
    </p>
  )
}

interface Fila {
  id: number
  tipo: string
  horas: string
}

const completas = (filas: Fila[]): Actividad[] =>
  filas
    .filter((f) => f.tipo.trim() && f.horas)
    .map((f) => ({ tipo: f.tipo.trim(), horas: Number(f.horas) }))

/**
 * Una fila por actividad. Solo se guardan las que ya tienen nombre y horas: la API rechaza las
 * incompletas y con ellas se perdería todo el envío.
 */
function ActividadesDelDia({
  iniciales,
  mets,
  alCambiar,
}: {
  iniciales: Actividad[]
  mets: { actividad: string; met: number }[]
  alCambiar: (actividades: Actividad[]) => void
}) {
  const lista = useId()
  const [filas, setFilas] = useState<Fila[]>(() =>
    iniciales.length
      ? iniciales.map((a, id) => ({ id, tipo: a.tipo, horas: String(a.horas) }))
      : [{ id: 0, tipo: '', horas: '' }],
  )
  const siguiente = useRef(filas.length)

  const aplicar = (nuevas: Fila[]) => {
    setFilas(nuevas)
    const guardables = completas(nuevas)
    if (JSON.stringify(guardables) !== JSON.stringify(completas(filas))) alCambiar(guardables)
  }
  const poner = (id: number, parcial: Partial<Fila>) =>
    aplicar(filas.map((f) => (f.id === id ? { ...f, ...parcial } : f)))

  return (
    <div className="flex flex-col gap-2">
      <datalist id={lista}>
        {mets.map((m) => (
          <option key={m.actividad} value={m.actividad} />
        ))}
      </datalist>
      <ul className="flex flex-col gap-2">
        {filas.map((f, i) => {
          const met = mets.find((m) => m.actividad === f.tipo)?.met
          return (
            <li key={f.id} className="flex flex-wrap items-start gap-2">
              <div className="min-w-52 flex-1">
                <Campo
                  etiqueta={`Actividad ${i + 1}`}
                  list={lista}
                  value={f.tipo}
                  ayuda={met != null ? `MET ${formatearNumero(met, 1)}` : undefined}
                  onChange={(e) => poner(f.id, { tipo: e.target.value })}
                />
              </div>
              <Selector
                etiqueta={`Horas de la actividad ${i + 1}`}
                value={f.horas}
                onChange={(e) => poner(f.id, { horas: e.target.value })}
              >
                <option value="">Sin elegir</option>
                {HORAS.map((h) => (
                  <option key={h} value={String(h)}>
                    {formatearNumero(h, 1)} h
                  </option>
                ))}
              </Selector>
              <button
                type="button"
                aria-label={`Quitar la actividad ${i + 1}`}
                className="mt-6.5 h-10 rounded-campo border border-linea px-3 text-sm text-secundario"
                onClick={() => aplicar(filas.filter((x) => x.id !== f.id))}
              >
                Quitar
              </button>
            </li>
          )
        })}
      </ul>
      <button
        type="button"
        className="self-start rounded-pildora border border-linea px-3 py-1 text-sm text-tinta"
        onClick={() => aplicar([...filas, { id: siguiente.current++, tipo: '', horas: '' }])}
      >
        Añadir actividad
      </button>
      {filas.some((f) => Boolean(f.tipo.trim()) !== Boolean(f.horas)) && (
        <p className="text-xs text-secundario">Cada fila se guarda al tener actividad y horas.</p>
      )}
    </div>
  )
}
