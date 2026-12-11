import { Campo } from '@/componentes/Campo'
import { formatearNumero } from '@/componentes/formato'
import { ModuloAutoguardado, Provisional, aNumero } from './ModuloAutoguardado'
import { AreaTexto, Selector, Tarjeta } from './ui'
import type { EstiloVida, RespuestasEstiloVida } from './tipos'

export function EstiloVidaPantalla() {
  return (
    <ModuloAutoguardado<EstiloVida>
      ruta="estilo-vida"
      numero="1.5"
      titulo="Estilo de vida"
      aviso={<Provisional duda="P-03" />}
    >
      {({ valor, cambiar }) => {
        const r = valor.respuestas ?? {}
        const poner = (parcial: Partial<RespuestasEstiloVida>) =>
          cambiar({ respuestas: { ...r, ...parcial } })
        const calculo = valor.calculo
        const factor = calculo?.factor
        return (
          <div className="grid gap-4 lg:grid-cols-2">
            <Tarjeta titulo="Hábitos">
              <div className="flex flex-col gap-3">
                <Campo
                  etiqueta="Ocupación"
                  defaultValue={r.ocupacion ?? ''}
                  onChange={(e) => poner({ ocupacion: e.target.value })}
                />
                <Campo
                  etiqueta="Pasatiempos"
                  defaultValue={r.hobbies ?? ''}
                  onChange={(e) => poner({ hobbies: e.target.value })}
                />
                <Campo
                  etiqueta="Horas de sueño"
                  inputMode="decimal"
                  defaultValue={r.sueno?.horas ?? ''}
                  onChange={(e) => poner({ sueno: { ...r.sueno, horas: aNumero(e.target.value) } })}
                />
                <Campo
                  etiqueta="Alcohol"
                  defaultValue={r.alcohol?.frecuencia ?? ''}
                  onChange={(e) => poner({ alcohol: { ...r.alcohol, frecuencia: e.target.value } })}
                />
                <Campo
                  etiqueta="Tabaco"
                  defaultValue={r.tabaco?.frecuencia ?? ''}
                  onChange={(e) => poner({ tabaco: { ...r.tabaco, frecuencia: e.target.value } })}
                />
              </div>
            </Tarjeta>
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
                  <Selector
                    etiqueta="Nivel de actividad"
                    value={valor.nivel}
                    onChange={(e) => cambiar({ nivel: e.target.value })}
                  >
                    <option value="">Sin elegir</option>
                    {calculo?.niveles.map((n) => (
                      <option key={n.nivel} value={n.nivel}>
                        {n.nombre}
                      </option>
                    ))}
                  </Selector>
                ) : (
                  <AreaTexto
                    etiqueta="Actividades (una por línea: nombre, horas)"
                    defaultValue={valor.actividades.map((a) => `${a.tipo}, ${a.horas}`).join('\n')}
                    onChange={(e) =>
                      cambiar({
                        actividades: e.target.value
                          .split('\n')
                          .map((l) => l.split(','))
                          .filter((p) => p[0]?.trim())
                          .map((p) => ({ tipo: p[0].trim(), horas: aNumero(p[1] ?? '') ?? 0 })),
                      })
                    }
                  />
                )}
                <p className="text-sm text-secundario">
                  Horas sumadas: {formatearNumero(calculo?.suma_horas ?? 0, 1)} de 24. Factor:{' '}
                  {factor?.valor != null ? formatearNumero(factor.valor, 2) : 'sin calcular'}{' '}
                  {factor?.provisional && <Provisional duda={calculo.pendiente} />}
                </p>
              </div>
            </Tarjeta>
          </div>
        )
      }}
    </ModuloAutoguardado>
  )
}
