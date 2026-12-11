import { Construction } from 'lucide-react'
import type { Submodulo } from './modulos'

/**
 * Pantalla «Estructura» (research R-17): se puede recorrer, pero los campos están
 * deshabilitados y no se guarda nada hasta que la clienta defina su contenido.
 */
export function PantallaEnDesarrollo({
  submodulo,
  campos = ['Campo 1', 'Campo 2', 'Campo 3'],
}: {
  submodulo: Pick<Submodulo, 'numero' | 'nombre'>
  campos?: string[]
}) {
  return (
    <section aria-labelledby="titulo-desarrollo" className="p-6">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="titulo-desarrollo" className="text-xl font-semibold text-bosque">
          {submodulo.numero} {submodulo.nombre}
        </h2>
        <span className="inline-flex items-center gap-1 rounded-pildora bg-crema px-2.5 py-0.5 text-xs font-medium text-tinta ring-1 ring-aji/60">
          <Construction aria-hidden className="size-3.5" />
          En desarrollo
        </span>
      </div>
      <p className="mt-1 text-sm text-secundario">
        Esta pantalla ya se puede recorrer, pero todavía no guarda datos.
      </p>
      <fieldset disabled className="mt-6 grid max-w-xl gap-4 opacity-70">
        <legend className="sr-only">Campos en desarrollo</legend>
        {campos.map((campo) => (
          <label key={campo} className="flex flex-col gap-1.5 text-sm font-medium text-tinta">
            {campo}
            <input
              type="text"
              disabled
              className="h-10 cursor-not-allowed rounded-campo border border-linea bg-salvia/50 px-3"
            />
          </label>
        ))}
      </fieldset>
    </section>
  )
}
