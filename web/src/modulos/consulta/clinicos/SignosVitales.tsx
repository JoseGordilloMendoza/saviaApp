import { Campo } from '@/componentes/Campo'
import { ModuloAutoguardado, aNumero } from './ModuloAutoguardado'
import { Tarjeta } from './ui'
import type { SignosVitales } from './tipos'

const ETIQUETAS = {
  presion_sistolica: 'Presión sistólica',
  presion_diastolica: 'Presión diastólica',
  glucosa_capilar: 'Glucosa capilar',
  frecuencia_cardiaca: 'Frecuencia cardíaca',
  otros: 'Otros signos',
}

export function SignosVitalesPantalla() {
  return (
    <ModuloAutoguardado<SignosVitales>
      ruta="signos-vitales"
      numero="1.1"
      titulo="Signos vitales"
      etiquetasConflicto={ETIQUETAS}
    >
      {({ valor, cambiar }) => {
        const numero = (
          clave:
            'presion_sistolica' | 'presion_diastolica' | 'glucosa_capilar' | 'frecuencia_cardiaca',
          etiqueta: string,
          ayuda: string,
        ) => (
          <Campo
            etiqueta={etiqueta}
            ayuda={ayuda}
            inputMode="decimal"
            defaultValue={valor[clave] ?? ''}
            onChange={(e) => cambiar({ [clave]: aNumero(e.target.value) })}
          />
        )
        const otros = Object.entries(valor.otros ?? {})
        return (
          <div className="grid gap-4 md:grid-cols-2">
            <Tarjeta titulo="Presión arterial">
              <div className="grid gap-3 sm:grid-cols-2">
                {numero('presion_sistolica', 'Sistólica', 'mmHg')}
                {numero('presion_diastolica', 'Diastólica', 'mmHg')}
              </div>
            </Tarjeta>
            <Tarjeta titulo="Otros valores">
              <div className="grid gap-3 sm:grid-cols-2">
                {numero('glucosa_capilar', 'Glucosa capilar', 'mg/dL')}
                {numero('frecuencia_cardiaca', 'Frecuencia cardíaca', 'latidos por minuto')}
              </div>
            </Tarjeta>
            <Tarjeta titulo="Otros signos">
              <div className="flex flex-col gap-2">
                {otros.map(([nombre, v]) => (
                  <div key={nombre} className="flex items-end gap-2">
                    <Campo
                      etiqueta={nombre}
                      defaultValue={v}
                      onChange={(e) =>
                        cambiar({ otros: { ...valor.otros, [nombre]: e.target.value } })
                      }
                    />
                    <button
                      type="button"
                      className="h-10 px-2 text-sm text-error"
                      onClick={() => {
                        const resto = { ...valor.otros }
                        delete resto[nombre]
                        cambiar({ otros: resto })
                      }}
                    >
                      Quitar
                    </button>
                  </div>
                ))}
                <form
                  className="flex items-end gap-2"
                  onSubmit={(e) => {
                    e.preventDefault()
                    const datos = new FormData(e.currentTarget)
                    const nombre = String(datos.get('nombre') ?? '').trim()
                    if (!nombre) return
                    cambiar({ otros: { ...valor.otros, [nombre]: '' } })
                    e.currentTarget.reset()
                  }}
                >
                  <Campo
                    etiqueta="Nuevo signo"
                    name="nombre"
                    placeholder="Por ejemplo, temperatura"
                  />
                  <button
                    type="submit"
                    className="h-10 rounded-campo bg-bosque px-3 text-sm text-white"
                  >
                    Agregar
                  </button>
                </form>
              </div>
            </Tarjeta>
          </div>
        )
      }}
    </ModuloAutoguardado>
  )
}
