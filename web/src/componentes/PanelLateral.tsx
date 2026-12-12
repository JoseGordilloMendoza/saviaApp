import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Maximize2, Minimize2, X } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Panel que se abre a la derecha, sin tapar el listado, para agregar datos.
 * Se puede ampliar (el formulario pasa a dos columnas) y se cierra con la X o con Esc.
 * Los formularios del interior deben usar `@xl:grid-cols-2` para aprovechar el modo ampliado.
 */
export function PanelLateral({
  abierto,
  titulo,
  alCerrar,
  children,
}: {
  abierto: boolean
  titulo: string
  alCerrar: () => void
  children: ReactNode
}) {
  const [amplio, setAmplio] = useState(false)
  const panel = useRef<HTMLElement>(null)

  // Al abrir, el foco pasa al primer campo; al cerrar, vuelve al botón que lo abrió.
  useEffect(() => {
    if (!abierto) return
    const anterior = document.activeElement as HTMLElement | null
    panel.current?.querySelector<HTMLElement>('input, select, textarea')?.focus()
    return () => anterior?.focus?.()
  }, [abierto])

  if (!abierto) return null

  function alTeclear(e: KeyboardEvent) {
    if (e.key === 'Escape') alCerrar()
  }

  return (
    <aside
      ref={panel}
      role="dialog"
      aria-label={titulo}
      onKeyDown={alTeclear}
      className={cn(
        'fixed top-14 right-0 bottom-0 z-30 flex w-full flex-col border-l border-linea bg-white shadow-2xl',
        'transition-[width] duration-200 sm:w-[26rem]',
        amplio && 'sm:w-[min(48rem,calc(100vw-3rem))]',
      )}
    >
      <header className="flex items-center gap-2 border-b border-linea px-4 py-3">
        <h2 className="mr-auto text-base font-semibold text-bosque">{titulo}</h2>
        <button
          type="button"
          aria-pressed={amplio}
          aria-label={amplio ? 'Reducir panel' : 'Ampliar panel'}
          title={amplio ? 'Reducir panel' : 'Ampliar panel'}
          onClick={() => setAmplio(!amplio)}
          className="hidden size-9 place-items-center rounded-pildora text-secundario outline-none hover:bg-salvia focus-visible:ring-2 focus-visible:ring-verde sm:grid"
        >
          {amplio ? (
            <Minimize2 aria-hidden className="size-4" />
          ) : (
            <Maximize2 aria-hidden className="size-4" />
          )}
        </button>
        <button
          type="button"
          aria-label="Cerrar panel"
          title="Cerrar panel"
          onClick={alCerrar}
          className="grid size-9 place-items-center rounded-pildora text-secundario outline-none hover:bg-salvia focus-visible:ring-2 focus-visible:ring-verde"
        >
          <X aria-hidden className="size-5" />
        </button>
      </header>
      <div className="@container flex-1 overflow-y-auto p-4">{children}</div>
    </aside>
  )
}
