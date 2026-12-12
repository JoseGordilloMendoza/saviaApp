import { formatearNumero } from '@/componentes/formato'
import { ModuloAutoguardado, Provisional } from '../clinicos/ModuloAutoguardado'
import { Tarjeta } from '../clinicos/ui'
import { ESTRUCTURA, VERSION_ESTRUCTURA } from './estructuraFrecuencia'
import type { Frecuencia, FrecuenciaConsumo } from './tipos'

const COLUMNAS: [Frecuencia, string, string][] = [
  ['diario', 'Diario', ''],
  ['casi_diario', 'Casi diario', '3 a 6 veces por semana'],
  ['semanal', 'Semanal', '1 a 2 veces por semana'],
  ['mensual', 'Mensual', '1 a 3 veces al mes'],
  ['nunca', 'Nunca', 'o casi nunca'],
]

export function FrecuenciaConsumoPantalla() {
  return (
    <ModuloAutoguardado<FrecuenciaConsumo>
      ruta="frecuencia-consumo"
      numero="3.3"
      titulo="Frecuencia de consumo e IAS"
      aviso={<Provisional duda="P-02" />}
    >
      {({ valor, cambiar }) => {
        const ias = valor.ias
        return (
          <div className="flex flex-col gap-4">
            <Tarjeta titulo="Índice de Alimentación Saludable (IAS)">
              {ias.valor !== null ? (
                <p className="text-sm text-tinta">
                  Puntaje: <strong>{formatearNumero(ias.valor, 0)}</strong>
                  {'categoria' in ias && ias.categoria ? ` · ${ias.categoria}` : ''}
                </p>
              ) : (
                <p className="text-sm text-secundario">
                  {'motivo' in ias && ias.motivo === 'pendiente_definicion'
                    ? 'Pendiente de definición: la clienta aún no define las reglas del IAS (P-02).'
                    : 'Faltan respuestas en las filas que cuentan para el IAS.'}
                </p>
              )}
            </Tarjeta>
            <div className="overflow-x-auto rounded-tarjeta border border-linea bg-white">
              <table className="w-full text-sm">
                <caption className="sr-only">Frecuencia de consumo por alimento</caption>
                <thead>
                  <tr className="border-b border-linea text-left text-secundario">
                    <th scope="col" className="px-3 py-2 font-medium">
                      Alimento
                    </th>
                    {COLUMNAS.map(([clave, nombre, detalle]) => (
                      <th key={clave} scope="col" className="px-3 py-2 text-center font-medium">
                        {nombre}
                        {detalle && <span className="block text-xs font-normal">{detalle}</span>}
                      </th>
                    ))}
                  </tr>
                </thead>
                {ESTRUCTURA.map((g) => (
                  <tbody key={g.filas[0].clave} className="border-t border-linea">
                    {g.encabezado && (
                      <tr>
                        <th
                          scope="colgroup"
                          colSpan={COLUMNAS.length + 1}
                          className="bg-crema px-3 py-1.5 text-left font-semibold text-bosque"
                        >
                          {g.encabezado}
                        </th>
                      </tr>
                    )}
                    {g.filas.map((f) => (
                      <tr key={f.clave} className={f.ias ? 'bg-verde/10' : undefined}>
                        <th
                          scope="row"
                          className={`py-2 pr-3 text-left text-tinta ${
                            f.ias ? 'pl-3 font-semibold' : 'pl-8 font-normal'
                          }`}
                        >
                          {f.nombre}
                          {f.ias && <span className="sr-only"> (cuenta para el IAS)</span>}
                        </th>
                        {COLUMNAS.map(([clave, nombre]) => (
                          <td key={clave} className="px-3 py-2 text-center">
                            <input
                              type="radio"
                              name={`freq-${f.clave}`}
                              aria-label={`${f.nombre}: ${nombre}`}
                              checked={valor.respuestas[f.clave] === clave}
                              onChange={() =>
                                cambiar({
                                  respuestas: { ...valor.respuestas, [f.clave]: clave },
                                  version_estructura: VERSION_ESTRUCTURA,
                                })
                              }
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
            </div>
            <p className="text-xs text-secundario">
              Las filas resaltadas son las que cuentan para el IAS; los subgrupos se registran sin
              calificar.
            </p>
          </div>
        )
      }}
    </ModuloAutoguardado>
  )
}
