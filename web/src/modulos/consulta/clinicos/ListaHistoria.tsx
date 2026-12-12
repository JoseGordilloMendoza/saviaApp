import { useId, useRef, useState } from 'react'
import { Campo } from '@/componentes/Campo'
import { Selector, Tarjeta } from './ui'

export interface Columna {
  clave: string
  etiqueta: string
  /** Sugerencias del autocompletado para esta columna. */
  sugerencias?: string[]
  /** Valores posibles: se elige de una lista en lugar de escribir. */
  opciones?: [string, string][]
  numero?: boolean
}

type Fila = Record<string, string>

interface Props<T> {
  titulo: string
  anadir: string
  columnas: Columna[]
  iniciales: T[]
  /** Lo que se guarda de una fila escrita, o `null` mientras esté incompleta. */
  convertir: (fila: Fila) => T | null
  alCambiar: (items: T[]) => void
  /** «Agregar» a las sugerencias lo escrito en la primera columna cuando aún no está. */
  alSugerir?: (nombre: string) => void
}

/**
 * Lista de la historia clínica, una fila por registro. Solo se envían las filas completas: la API
 * rechaza las que no lo están y con ellas se perdería todo el guardado.
 */
export function ListaHistoria<T extends object>({
  titulo,
  anadir,
  columnas,
  iniciales,
  convertir,
  alCambiar,
  alSugerir,
}: Props<T>) {
  const base = useId()
  const [filas, setFilas] = useState<{ id: number; valores: Fila }[]>(() =>
    iniciales.map((item, id) => ({
      id,
      valores: Object.fromEntries(
        columnas.map((c) => [c.clave, String((item as Record<string, unknown>)[c.clave] ?? '')]),
      ),
    })),
  )
  const siguiente = useRef(filas.length)

  const completas = (lista: typeof filas) =>
    lista.flatMap((f) => {
      const item = convertir(f.valores)
      return item ? [item] : []
    })
  const aplicar = (nuevas: typeof filas) => {
    setFilas(nuevas)
    const guardables = completas(nuevas)
    if (JSON.stringify(guardables) !== JSON.stringify(completas(filas))) alCambiar(guardables)
  }

  return (
    <Tarjeta titulo={titulo}>
      <div className="flex flex-col gap-3">
        {columnas.map(
          (c) =>
            c.sugerencias && (
              <datalist key={c.clave} id={`${base}-${c.clave}`}>
                {c.sugerencias.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            ),
        )}
        {filas.map((fila) => {
          const nombre = fila.valores[columnas[0].clave]?.trim() ?? ''
          const nueva =
            alSugerir &&
            nombre.length > 2 &&
            !columnas[0].sugerencias?.some((s) => s.toLowerCase() === nombre.toLowerCase())
          return (
            <div key={fila.id} className="flex flex-wrap items-end gap-2">
              {columnas.map((c) => {
                const poner = (valor: string) =>
                  aplicar(
                    filas.map((x) =>
                      x.id === fila.id ? { ...x, valores: { ...x.valores, [c.clave]: valor } } : x,
                    ),
                  )
                return c.opciones ? (
                  <Selector
                    key={c.clave}
                    etiqueta={c.etiqueta}
                    value={fila.valores[c.clave]}
                    onChange={(e) => poner(e.target.value)}
                  >
                    <option value="">Sin elegir</option>
                    {c.opciones.map(([valor, texto]) => (
                      <option key={valor} value={valor}>
                        {texto}
                      </option>
                    ))}
                  </Selector>
                ) : (
                  <Campo
                    key={c.clave}
                    etiqueta={c.etiqueta}
                    list={c.sugerencias ? `${base}-${c.clave}` : undefined}
                    inputMode={c.numero ? 'numeric' : undefined}
                    maxLength={c.numero ? 4 : 200}
                    value={fila.valores[c.clave]}
                    onChange={(e) => poner(e.target.value)}
                  />
                )
              })}
              {nueva && (
                <button
                  type="button"
                  className="h-10 rounded-campo border border-linea px-3 text-sm text-bosque"
                  onClick={() => alSugerir(nombre)}
                >
                  Agregar a las sugerencias
                </button>
              )}
              <button
                type="button"
                className="h-10 px-2 text-sm text-error"
                onClick={() => aplicar(filas.filter((x) => x.id !== fila.id))}
              >
                Quitar
              </button>
            </div>
          )
        })}
        <button
          type="button"
          className="self-start rounded-campo border border-linea px-3 py-1.5 text-sm"
          onClick={() => {
            const valores = Object.fromEntries(columnas.map((c) => [c.clave, '']))
            aplicar([...filas, { id: siguiente.current++, valores }])
          }}
        >
          {anadir}
        </button>
      </div>
    </Tarjeta>
  )
}
