import type { Alimento } from './tipos'

/** Nutrientes que la fuente (TPCA) puede traer además de los cinco principales, en orden. */
const OTROS: { clave: string; etiqueta: string; unidad: string }[] = [
  { clave: 'energia', etiqueta: 'Energía', unidad: 'kJ' },
  { clave: 'agua', etiqueta: 'Agua', unidad: 'g' },
  { clave: 'carbohidratos_totales', etiqueta: 'Carbohidratos totales', unidad: 'g' },
  { clave: 'carbohidratos_disponibles', etiqueta: 'Carbohidratos disponibles', unidad: 'g' },
  { clave: 'cenizas', etiqueta: 'Cenizas', unidad: 'g' },
  { clave: 'calcio', etiqueta: 'Calcio', unidad: 'mg' },
  { clave: 'fosforo', etiqueta: 'Fósforo', unidad: 'mg' },
  { clave: 'zinc', etiqueta: 'Zinc', unidad: 'mg' },
  { clave: 'hierro', etiqueta: 'Hierro', unidad: 'mg' },
  { clave: 'sodio', etiqueta: 'Sodio', unidad: 'mg' },
  { clave: 'potasio', etiqueta: 'Potasio', unidad: 'mg' },
  { clave: 'caroteno_equiv', etiqueta: 'Caroteno equivalente', unidad: 'µg' },
  { clave: 'vitamina_a_equiv', etiqueta: 'Vitamina A equivalente', unidad: 'µg' },
  { clave: 'tiamina', etiqueta: 'Tiamina', unidad: 'mg' },
  { clave: 'riboflavina', etiqueta: 'Riboflavina', unidad: 'mg' },
  { clave: 'niacina', etiqueta: 'Niacina', unidad: 'mg' },
  { clave: 'vitamina_c', etiqueta: 'Vitamina C', unidad: 'mg' },
  { clave: 'acido_folico', etiqueta: 'Ácido fólico', unidad: 'µg' },
]

const formato = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 })

function textoDe(a: Alimento, clave: string, unidad: string) {
  const dato = a.otros_nutrientes?.[clave]
  return typeof dato?.valor === 'number'
    ? `${formato.format(dato.valor)} ${dato.unidad ?? unidad}`
    : 'No disponible'
}

/** Nutrientes adicionales, medidas caseras y fuente de un alimento, plegados bajo un resumen. */
export function DetalleAlimento({ a }: { a: Alimento }) {
  const conOtros = a.origen === 'comun' || Object.keys(a.otros_nutrientes ?? {}).length > 0
  const claves = new Set(OTROS.map((o) => o.clave))
  const extras = Object.keys(a.otros_nutrientes ?? {}).filter((c) => !claves.has(c))
  if (!conOtros && a.medidas.length === 0) return null
  return (
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer text-bosque">
        Más nutrientes y medidas caseras ({a.medidas.length}{' '}
        {a.medidas.length === 1 ? 'medida' : 'medidas'})
      </summary>
      <div className="mt-2 grid gap-4 sm:grid-cols-2">
        {conOtros && (
          <div>
            <h3 className="text-xs font-semibold text-secundario">
              Por 100 g de porción comestible
            </h3>
            <dl className="mt-1 grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5">
              {OTROS.map((o) => (
                <div key={o.clave} className="contents">
                  <dt className="text-secundario">{o.etiqueta}</dt>
                  <dd className="text-right">{textoDe(a, o.clave, o.unidad)}</dd>
                </div>
              ))}
              {extras.map((c) => (
                <div key={c} className="contents">
                  <dt className="text-secundario">{c.replaceAll('_', ' ')}</dt>
                  <dd className="text-right">{textoDe(a, c, '')}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
        <div>
          <h3 className="text-xs font-semibold text-secundario">Medidas caseras</h3>
          {a.medidas.length === 0 ? (
            <p className="mt-1 text-secundario">Sin medidas registradas para este alimento.</p>
          ) : (
            <ul className="mt-1 flex flex-col gap-0.5">
              {a.medidas.map((m) => (
                <li key={m.medida} className="flex justify-between gap-3">
                  <span>{m.medida}</span>
                  <span>{formato.format(m.gramos)} g</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {a.fuente && <p className="mt-2 text-xs text-secundario">Fuente: {a.fuente}</p>}
    </details>
  )
}
