import { Campo } from '@/componentes/Campo'
import { formatearNumero } from '@/componentes/formato'
import { ModuloAutoguardado, aNumero } from '../clinicos/ModuloAutoguardado'
import { Tarjeta } from '../clinicos/ui'
import type { Cantidad, Requerimiento } from './tipos'

const CAMPOS = [
  ['energia_kcal', 'Energía (kcal)'],
  ['proteinas_g', 'Proteínas (g)'],
  ['carbohidratos_g', 'Carbohidratos (g)'],
  ['grasas_g', 'Grasas (g)'],
  ['agua_ml', 'Agua (ml)'],
] as const

function porKg(c: Cantidad | undefined) {
  if (!c || !('unidad' in c))
    return c && 'motivo' in c && c.motivo === 'falta_peso' ? 'falta el peso' : '—'
  return `${formatearNumero(c.valor)} ${c.unidad}`
}

export function RequerimientosPantalla() {
  return (
    <ModuloAutoguardado<Requerimiento> ruta="requerimiento" numero="4.2" titulo="Requerimientos">
      {({ valor, cambiar }) => (
        <div className="grid gap-4 lg:grid-cols-2">
          <Tarjeta titulo="Valores indicados por la nutricionista">
            <p className="mb-3 text-sm text-secundario">
              Se ingresan a mano. El cálculo automático llega en una versión posterior.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {CAMPOS.map(([clave, etiqueta]) => (
                <Campo
                  key={clave}
                  etiqueta={etiqueta}
                  inputMode="decimal"
                  defaultValue={valor[clave] ?? ''}
                  onChange={(e) => cambiar({ [clave]: aNumero(e.target.value) })}
                />
              ))}
            </div>
          </Tarjeta>
          <Tarjeta titulo="Por kilo de peso actual">
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <dt>Proteínas</dt>
              <dd>{porKg(valor.por_kg?.proteinas_g)}</dd>
              <dt>Carbohidratos</dt>
              <dd>{porKg(valor.por_kg?.carbohidratos_g)}</dd>
              <dt>Grasas</dt>
              <dd>{porKg(valor.por_kg?.grasas_g)}</dd>
            </dl>
          </Tarjeta>
        </div>
      )}
    </ModuloAutoguardado>
  )
}
