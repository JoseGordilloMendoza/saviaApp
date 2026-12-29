import { Campo } from '@/componentes/Campo'
import { ActividadFisica } from './ActividadFisica'
import { ModuloAutoguardado, Provisional, aNumero } from './ModuloAutoguardado'
import { AreaTexto, Selector, Tarjeta } from './ui'
import type { Escala, EstiloVida, RespuestasEstiloVida, Sustancia } from './tipos'

const NIVELES_EDUCATIVOS = [
  ['ninguno', 'Ninguno'],
  ['primaria', 'Primaria'],
  ['secundaria', 'Secundaria'],
  ['tecnico', 'Técnico'],
  ['universitario', 'Universitario'],
  ['posgrado', 'Posgrado'],
]

const SUSTANCIAS = [
  ['alcohol', 'Alcohol'],
  ['tabaco', 'Tabaco'],
  ['drogas', 'Drogas'],
] as const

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
        return (
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Tarjeta titulo="Datos generales">
              <div className="flex flex-col gap-3">
                <Selector
                  etiqueta="Nivel educativo"
                  value={r.nivel_educativo ?? ''}
                  onChange={(e) => poner({ nivel_educativo: e.target.value || null })}
                >
                  <option value="">Sin dato</option>
                  {NIVELES_EDUCATIVOS.map(([clave, nombre]) => (
                    <option key={clave} value={clave}>
                      {nombre}
                    </option>
                  ))}
                </Selector>
                <Campo
                  etiqueta="Ocupación"
                  maxLength={200}
                  defaultValue={r.ocupacion ?? ''}
                  onChange={(e) => poner({ ocupacion: e.target.value })}
                />
                <Campo
                  etiqueta="Pasatiempos"
                  maxLength={500}
                  defaultValue={r.hobbies ?? ''}
                  onChange={(e) => poner({ hobbies: e.target.value })}
                />
              </div>
            </Tarjeta>

            <Tarjeta titulo="Estrés, sueño y motivación">
              <div className="flex flex-col gap-4">
                <EscalaConComentario
                  nombre="Estrés"
                  valor={r.estres}
                  alCambiar={(estres) => poner({ estres })}
                />
                <div className="grid gap-2 sm:grid-cols-[9rem_1fr]">
                  <Campo
                    etiqueta="Horas de sueño"
                    inputMode="decimal"
                    defaultValue={String(r.sueno?.horas ?? '').replace('.', ',')}
                    onChange={(e) =>
                      poner({ sueno: { ...r.sueno, horas: aNumero(e.target.value) } })
                    }
                  />
                  <AreaTexto
                    etiqueta="Comentario sobre el sueño"
                    rows={2}
                    maxLength={1000}
                    defaultValue={r.sueno?.comentario ?? ''}
                    onChange={(e) => poner({ sueno: { ...r.sueno, comentario: e.target.value } })}
                  />
                </div>
                <EscalaConComentario
                  nombre="Motivación"
                  valor={r.motivacion}
                  alCambiar={(motivacion) => poner({ motivacion })}
                />
              </div>
            </Tarjeta>

            <div className="lg:col-span-2">
              <Tarjeta titulo="Consumo de sustancias">
                <div className="flex flex-col gap-3">
                  {SUSTANCIAS.map(([clave, nombre]) => (
                    <FilaSustancia
                      key={clave}
                      nombre={nombre}
                      valor={r[clave]}
                      alCambiar={(sustancia) => poner({ [clave]: sustancia })}
                    />
                  ))}
                </div>
              </Tarjeta>
            </div>

            <div className="lg:col-span-2">
              <ActividadFisica valor={valor} cambiar={cambiar} />
            </div>
          </div>
        )
      }}
    </ModuloAutoguardado>
  )
}

function EscalaConComentario({
  nombre,
  valor,
  alCambiar,
}: {
  nombre: string
  valor?: Escala
  alCambiar: (escala: Escala) => void
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-[9rem_1fr]">
      <Selector
        etiqueta={`${nombre} (1 a 10)`}
        value={valor?.valor ?? ''}
        onChange={(e) =>
          alCambiar({ ...valor, valor: e.target.value ? Number(e.target.value) : null })
        }
      >
        <option value="">Sin dato</option>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </Selector>
      <AreaTexto
        etiqueta={`Comentario sobre ${nombre.toLowerCase()}`}
        rows={2}
        maxLength={1000}
        defaultValue={valor?.comentario ?? ''}
        onChange={(e) => alCambiar({ ...valor, comentario: e.target.value })}
      />
    </div>
  )
}

function FilaSustancia({
  nombre,
  valor,
  alCambiar,
}: {
  nombre: string
  valor?: Sustancia
  alCambiar: (sustancia: Sustancia) => void
}) {
  const campo = (clave: keyof Sustancia, etiqueta: string) => (
    <Campo
      etiqueta={etiqueta}
      maxLength={200}
      defaultValue={valor?.[clave] ?? ''}
      onChange={(e) => alCambiar({ ...valor, [clave]: e.target.value })}
    />
  )
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-semibold text-bosque">{nombre}</legend>
      <div className="grid gap-2 sm:grid-cols-3">
        {campo('tipo', 'Tipo')}
        {campo('cantidad', 'Cantidad')}
        {campo('frecuencia', 'Frecuencia')}
      </div>
    </fieldset>
  )
}
