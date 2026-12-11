import { useId } from 'react'
import { Campo } from '@/componentes/Campo'
import { ModuloAutoguardado } from '../clinicos/ModuloAutoguardado'
import { AreaTexto, Tarjeta } from '../clinicos/ui'
import type { Antecedentes, PatronComida, Pregunta, RespuestasAntecedentes } from './tipos'

type ClavePregunta =
  'dietas_previas' | 'abandono_dieta' | 'facilidad_peso' | 'alergias' | 'intolerancias'

const PREGUNTAS: [ClavePregunta, string][] = [
  ['dietas_previas', '¿Ha hecho dietas antes?'],
  ['abandono_dieta', '¿Ha abandonado alguna dieta?'],
  ['facilidad_peso', '¿Sube o baja de peso con facilidad?'],
  ['alergias', '¿Tiene alergias alimentarias?'],
  ['intolerancias', '¿Tiene intolerancias alimentarias?'],
]
const TIEMPOS = ['Desayuno', 'Media mañana', 'Almuerzo', 'Media tarde', 'Cena']

/** Pregunta sí/no: el comentario aparece solo cuando la respuesta es «sí». */
function PreguntaSiNo({
  texto,
  valor,
  alCambiar,
}: {
  texto: string
  valor: Pregunta | undefined
  alCambiar: (p: Pregunta) => void
}) {
  const nombre = useId()
  const actual = valor?.si_no ?? null
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium text-tinta">{texto}</legend>
      <div className="flex gap-4 text-sm">
        {(
          [
            ['Sí', true],
            ['No', false],
          ] as const
        ).map(([etiqueta, v]) => (
          <label key={etiqueta} className="flex items-center gap-1.5">
            <input
              type="radio"
              name={nombre}
              checked={actual === v}
              onChange={() => alCambiar({ ...valor, si_no: v })}
            />
            {etiqueta}
          </label>
        ))}
      </div>
      {actual === true && (
        <Campo
          etiqueta="Comentario"
          defaultValue={valor?.comentario ?? ''}
          onChange={(e) => alCambiar({ ...valor, si_no: true, comentario: e.target.value })}
        />
      )}
    </fieldset>
  )
}

export function AntecedentesDieteticosPantalla() {
  return (
    <ModuloAutoguardado<Antecedentes>
      ruta="antecedentes-dieteticos"
      numero="3.1"
      titulo="Antecedentes dietéticos"
    >
      {({ valor, cambiar }) => {
        const r = valor.respuestas ?? {}
        const poner = (parcial: Partial<RespuestasAntecedentes>) =>
          cambiar({ respuestas: { ...r, ...parcial } })
        const patron = TIEMPOS.map(
          (t): PatronComida => r.patron?.find((p) => p.tiempo_comida === t) ?? { tiempo_comida: t },
        )
        const ponerPatron = (tiempo: string, parcial: Partial<PatronComida>) =>
          poner({
            patron: patron.map((p) => (p.tiempo_comida === tiempo ? { ...p, ...parcial } : p)),
          })
        return (
          <div className="grid gap-4 lg:grid-cols-2">
            <Tarjeta titulo="Historia alimentaria">
              <div className="flex flex-col gap-4">
                {PREGUNTAS.map(([clave, texto]) => (
                  <PreguntaSiNo
                    key={clave}
                    texto={texto}
                    valor={r[clave]}
                    alCambiar={(p) => poner({ [clave]: p })}
                  />
                ))}
                <AreaTexto
                  etiqueta="Preferencias y rechazos"
                  defaultValue={r.preferencias ?? ''}
                  onChange={(e) => poner({ preferencias: e.target.value })}
                />
              </div>
            </Tarjeta>
            <Tarjeta titulo="Patrón de comidas">
              <div className="flex flex-col gap-4">
                {patron.map((p) => (
                  <div key={p.tiempo_comida} className="grid gap-2 sm:grid-cols-2">
                    <p className="text-sm font-medium text-tinta sm:col-span-2">
                      {p.tiempo_comida}
                    </p>
                    <Campo
                      etiqueta={`Dónde come (${p.tiempo_comida})`}
                      defaultValue={p.donde_come ?? ''}
                      onChange={(e) =>
                        ponerPatron(p.tiempo_comida!, { donde_come: e.target.value })
                      }
                    />
                    <Campo
                      etiqueta={`Quién lo prepara (${p.tiempo_comida})`}
                      defaultValue={p.quien_prepara ?? ''}
                      onChange={(e) =>
                        ponerPatron(p.tiempo_comida!, { quien_prepara: e.target.value })
                      }
                    />
                  </div>
                ))}
              </div>
            </Tarjeta>
          </div>
        )
      }}
    </ModuloAutoguardado>
  )
}
