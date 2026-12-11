import { Construction } from 'lucide-react'

/** Sección del portal cuya pantalla llega en una historia posterior. */
export function PaginaEnConstruccion({ titulo, detalle }: { titulo: string; detalle?: string }) {
  return (
    <section className="mx-auto w-full max-w-3xl p-8">
      <h1 className="text-2xl font-semibold text-bosque">{titulo}</h1>
      <p className="mt-3 inline-flex items-center gap-2 rounded-pildora bg-crema px-3 py-1 text-sm text-tinta ring-1 ring-aji/60">
        <Construction aria-hidden className="size-4" />
        En desarrollo
      </p>
      {detalle && <p className="mt-4 text-sm text-secundario">{detalle}</p>}
    </section>
  )
}
