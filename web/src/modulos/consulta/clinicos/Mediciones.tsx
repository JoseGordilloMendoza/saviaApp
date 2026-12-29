import { useState } from 'react'
import { Activity, Info, Ruler, Scale } from 'lucide-react'
import { Campo } from '@/componentes/Campo'
import { formatearNumero } from '@/componentes/formato'
import { textoMotivo } from '@/componentes/ValorCalculado'
import { ModuloAutoguardado, Provisional, aNumero } from './ModuloAutoguardado'
import { Selector, Tarjeta } from './ui'
import type { Versionado } from './tipos'

interface Calculo {
  valor: number | null
  unidad?: string
  motivo?: string
  clasificacion?: string
  riesgo?: string | null
  complexion?: string
  diferencia_kg?: number
  provisional?: boolean
}
interface Grasa {
  rfm: Calculo
  indice_antropometrico: Calculo
  promedio: Calculo
  clasificacion: string | null
  escala: { clasificacion: string; minimo: number; maximo: number }[]
}
interface Calculos {
  disponible: boolean
  motivo?: string
  imc: Calculo
  diferencia_peso_usual: Calculo
  peso_inicial: Calculo
  variacion: Calculo
  amplitud: Calculo
  cintura: Calculo
  cintura_talla: Calculo
  cintura_cadera: Calculo
  complexion: Calculo
  porcentaje_grasa: Grasa
  peso_ideal: Calculo
  metodos_peso_ideal: string[]
}
type Medidas = {
  talla_cm: number | null
  peso_actual: number | null
  peso_usual: number | null
  peso_minimo: number | null
  peso_maximo: number | null
  cintura: number | null
  cadera: number | null
  muneca: number | null
  diametro_humeral: number | null
  metodo_peso_ideal: string
}
type Medicion = Versionado & Medidas & { calculos: Calculos; confirmar_fuera_de_rango?: boolean }

const CAMPOS: { clave: keyof Medidas; etiqueta: string; unidad: string }[] = [
  { clave: 'talla_cm', etiqueta: 'Talla', unidad: 'cm' },
  { clave: 'peso_actual', etiqueta: 'Peso actual', unidad: 'kg' },
  { clave: 'peso_usual', etiqueta: 'Peso usual', unidad: 'kg' },
  { clave: 'peso_minimo', etiqueta: 'Peso mínimo', unidad: 'kg' },
  { clave: 'peso_maximo', etiqueta: 'Peso máximo', unidad: 'kg' },
  { clave: 'cintura', etiqueta: 'Cintura', unidad: 'cm' },
  { clave: 'cadera', etiqueta: 'Cadera', unidad: 'cm' },
  { clave: 'muneca', etiqueta: 'Muñeca', unidad: 'cm' },
  { clave: 'diametro_humeral', etiqueta: 'Diámetro humeral', unidad: 'cm' },
]
const METODOS: Record<string, string> = {
  imc: 'Por IMC',
  grasa_ideal: 'Por % de grasa ideal',
  frisancho: 'Percentiles de Frisancho',
}

function Fila({ nombre, c, decimales = 1 }: { nombre: string; c: Calculo; decimales?: 0 | 1 | 2 }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-linea/60 py-1.5 text-sm">
      <span>{nombre}</span>
      <span className="font-medium">
        {c.valor === null ? (
          <span className="text-secundario">{textoMotivo(c.motivo)}</span>
        ) : (
          <>
            {formatearNumero(c.valor, decimales)} {c.unidad}
            {(c.clasificacion ?? c.complexion ?? c.riesgo) && (
              <span className="ml-2 rounded-pildora bg-crema px-2 text-xs">
                {c.clasificacion ?? c.complexion ?? c.riesgo}
              </span>
            )}
            {c.provisional && (
              <span className="ml-2">
                <Provisional duda="P-03" children="Provisional" />
              </span>
            )}
          </>
        )}
      </span>
    </div>
  )
}

export function MedicionesPantalla() {
  const [verEscala, setVerEscala] = useState(false)
  return (
    <ModuloAutoguardado<Medicion> ruta="mediciones" numero="2.1" titulo="Mediciones básicas">
      {({ valor, cambiar }) => {
        const c = valor.calculos
        const g = c.disponible ? c.porcentaje_grasa : null
        const ideal = c.disponible ? c.peso_ideal : null
        return (
          <div className="grid gap-4 lg:grid-cols-2">
            <Tarjeta titulo="Medidas" icono={<Ruler className="size-5" />}>
              <div className="grid gap-3 sm:grid-cols-2">
                {CAMPOS.map((f) => (
                  <Campo
                    key={f.clave}
                    etiqueta={`${f.etiqueta} (${f.unidad})`}
                    inputMode="decimal"
                    defaultValue={valor[f.clave] ?? ''}
                    onChange={(e) => cambiar({ [f.clave]: aNumero(e.target.value) })}
                  />
                ))}
              </div>
              <label className="mt-3 flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={valor.confirmar_fuera_de_rango ?? false}
                  onChange={(e) => cambiar({ confirmar_fuera_de_rango: e.target.checked })}
                />
                Confirmo las medidas fuera de lo habitual
              </label>
            </Tarjeta>
            <div className="flex flex-col gap-4">
              {!c.disponible ? (
                <Tarjeta titulo="Cálculos" icono={<Activity className="size-5" />}>
                  <p className="text-sm text-secundario">
                    Las medidas se guardan, pero no hay cálculos ni interpretación automáticos para
                    este grupo.
                  </p>
                </Tarjeta>
              ) : (
                <details open>
                  <summary className="cursor-pointer text-base font-semibold text-bosque">
                    Cálculos
                  </summary>
                  <Tarjeta>
                    <Fila nombre="IMC" c={c.imc} />
                    <Fila nombre="Diferencia con el peso usual" c={c.diferencia_peso_usual} />
                    <Fila nombre="Peso inicial (primera consulta)" c={c.peso_inicial} />
                    <Fila nombre="Variación" c={c.variacion} />
                    <Fila nombre="Amplitud" c={c.amplitud} />
                    <Fila nombre="Riesgo por cintura" c={c.cintura} />
                    <Fila nombre="Cintura/talla" c={c.cintura_talla} decimales={2} />
                    <Fila nombre="Cintura/cadera" c={c.cintura_cadera} decimales={2} />
                    <Fila nombre="Complexión" c={c.complexion} decimales={2} />
                    {g && (
                      <div className="py-1.5 text-sm">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1">
                            % de grasa (promedio)
                            <button
                              type="button"
                              aria-label="Ver la escala de clasificación"
                              aria-expanded={verEscala}
                              onClick={() => setVerEscala(!verEscala)}
                            >
                              <Info className="size-4" aria-hidden />
                            </button>
                          </span>
                          <span className="font-medium">
                            {g.promedio.valor === null
                              ? textoMotivo(g.promedio.motivo)
                              : `${formatearNumero(g.promedio.valor, 1)} % · ${g.clasificacion ?? ''}`}{' '}
                            <Provisional duda="P-17" children="Provisional" />
                          </span>
                        </div>
                        {g.promedio.valor != null && g.promedio.valor >= 0 && g.promedio.valor <= 100 && (
                          <meter aria-label="Porcentaje de grasa corporal" min={0} max={100}
                            value={g.promedio.valor} className="my-2 h-3 w-full accent-verde" />
                        )}
                        <p className="text-xs text-secundario">
                          RFM:{' '}
                          {g.rfm.valor === null
                            ? textoMotivo(g.rfm.motivo)
                            : `${formatearNumero(g.rfm.valor, 1)} %`}{' '}
                          · Índice antropométrico: {textoMotivo(g.indice_antropometrico.motivo)}
                        </p>
                        {verEscala && (
                          <ul className="mt-1 text-xs">
                            {g.escala.map((t) => (
                              <li key={t.clasificacion}>
                                {t.clasificacion}: {t.minimo} a {t.maximo} %
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </Tarjeta>
                </details>
              )}
              {c.disponible && ideal && (
                <Tarjeta titulo="Peso ideal" icono={<Scale className="size-5" />}>
                  <Selector
                    etiqueta="Método"
                    value={valor.metodo_peso_ideal}
                    onChange={(e) => cambiar({ metodo_peso_ideal: e.target.value })}
                  >
                    <option value="">Elegir método</option>
                    {c.metodos_peso_ideal.map((m) => (
                      <option key={m} value={m}>
                        {METODOS[m] ?? m}
                      </option>
                    ))}
                  </Selector>
                  {ideal.diferencia_kg !== undefined ? (
                    <p
                      className={`mt-2 text-sm font-medium ${ideal.diferencia_kg > 0 ? 'text-error' : 'text-aviso'}`}
                    >
                      {ideal.diferencia_kg > 0 ? 'Exceso' : 'Déficit'} de{' '}
                      {formatearNumero(Math.abs(ideal.diferencia_kg), 1)} kg{' '}
                      <Provisional duda="P-03" children="Provisional" />
                    </p>
                  ) : (
                    <p className="mt-2 text-sm text-secundario">{textoMotivo(ideal.motivo)}</p>
                  )}
                </Tarjeta>
              )}
            </div>
          </div>
        )
      }}
    </ModuloAutoguardado>
  )
}
