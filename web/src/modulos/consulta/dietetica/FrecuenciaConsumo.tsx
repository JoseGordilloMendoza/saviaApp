import { formatearNumero } from '@/componentes/formato'
import { ModuloAutoguardado, Provisional } from '../clinicos/ModuloAutoguardado'
import { Tarjeta } from '../clinicos/ui'
import { ESTRUCTURA, VERSION_ESTRUCTURA } from './estructuraFrecuencia'
import type { Frecuencia, FrecuenciaConsumo } from './tipos'

const COLUMNAS: [Frecuencia, string][] = [
  ['diario', 'Diario'],
  ['casi_diario', 'Casi diario'],
  ['semanal', 'Semanal'],
  ['mensual', 'Mensual'],
  ['nunca', 'Nunca'],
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
                    {COLUMNAS.map(([, nombre]) => (
                      <th key={nombre} scope="col" className="px-3 py-2 text-center font-medium">
                        {nombre}
                      </th>
                    ))}
                  </tr>
                </thead>
                {ESTRUCTURA.map((g) => (
                  <tbody key={g.grupo}>
                    <tr>
                      <th
                        scope="colgroup"
                        colSpan={COLUMNAS.length + 1}
                        className="bg-crema px-3 py-1.5 text-left font-semibold text-bosque"
                      >
                        {g.grupo}
                      </th>
                    </tr>
                    {g.filas.map((f) => (
                      <tr key={f.clave} className={f.ias ? 'bg-verde/10' : undefined}>
                        <th scope="row" className="px-3 py-2 text-left font-normal text-tinta">
                          {f.nombre}
                          {f.ias && (
                            <span className="ml-2 text-xs text-secundario">
                              (cuenta para el IAS)
                            </span>
                          )}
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
          </div>
        )
      }}
    </ModuloAutoguardado>
  )
}
