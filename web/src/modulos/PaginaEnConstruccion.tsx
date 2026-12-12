import { Construction } from 'lucide-react'
import { TituloVista, Vista } from '@/componentes/Vista'

/** Sección del portal cuya pantalla llega en una historia posterior. */
export function PaginaEnConstruccion({ titulo, detalle }: { titulo: string; detalle?: string }) {
  return (
    <Vista ancho="angosta">
      <TituloVista>{titulo}</TituloVista>
      <p className="inline-flex items-center self-start gap-2 rounded-pildora bg-crema px-3 py-1 text-sm text-tinta ring-1 ring-aji/60">
        <Construction aria-hidden className="size-4" />
        En desarrollo
      </p>
      {detalle && <p className="text-sm text-secundario">{detalle}</p>}
    </Vista>
  )
}
