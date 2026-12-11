import { Button } from '@/components/ui/button'
import type { Conflicto, Versionado } from './useGuardadoAutomatico'

interface Props<T extends Versionado> {
  conflicto: Conflicto<T>
  /** Nombre legible de cada campo; los que no estén aquí se muestran con su clave. */
  etiquetas?: Partial<Record<keyof T & string, string>>
  alElegir: (eleccion: 'mio' | 'servidor') => void
}

const texto = (v: unknown) =>
  v === null || v === undefined || v === ''
    ? '—'
    : typeof v === 'object'
      ? JSON.stringify(v)
      : String(v)

/** Muestra ambas versiones, solo en los campos que difieren, para elegir cuál conservar. */
export function DialogoConflicto<T extends Versionado>({
  conflicto,
  etiquetas,
  alElegir,
}: Props<T>) {
  const claves = (Object.keys(conflicto.mio) as (keyof T & string)[]).filter(
    (k) =>
      k !== 'version' && JSON.stringify(conflicto.mio[k]) !== JSON.stringify(conflicto.servidor[k]),
  )
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-tinta/40 p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="titulo-conflicto"
        className="w-full max-w-2xl rounded-tarjeta bg-white p-6 shadow-lg"
      >
        <h2 id="titulo-conflicto" className="text-lg font-semibold text-bosque">
          Otro cambio se guardó antes que el tuyo
        </h2>
        <p className="mt-1 text-sm text-secundario">
          Elige qué versión conservar. Solo se muestran los campos que difieren.
        </p>
        <table className="mt-4 w-full text-left text-sm">
          <thead>
            <tr className="text-secundario">
              <th className="py-1 pr-3 font-medium">Campo</th>
              <th className="py-1 pr-3 font-medium">Tu versión</th>
              <th className="py-1 font-medium">Versión guardada</th>
            </tr>
          </thead>
          <tbody>
            {claves.map((k) => (
              <tr key={k} className="border-t border-linea align-top">
                <td className="py-2 pr-3 text-tinta">{etiquetas?.[k] ?? k}</td>
                <td className="py-2 pr-3 break-words">{texto(conflicto.mio[k])}</td>
                <td className="py-2 break-words">{texto(conflicto.servidor[k])}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={() => alElegir('servidor')}>
            Conservar la guardada
          </Button>
          <Button onClick={() => alElegir('mio')}>Conservar la mía</Button>
        </div>
      </div>
    </div>
  )
}
