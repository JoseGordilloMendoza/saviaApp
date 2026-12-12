import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'

const ANCHOS = {
  /** Formularios y fichas de una persona. */
  angosta: 'max-w-3xl',
  /** Listados de la base de datos. */
  media: 'max-w-5xl',
  /** Tablas con varias columnas. */
  ancha: 'max-w-6xl',
  /** Vistas que aprovechan todo el ancho, como la agenda. */
  completa: '',
} as const

/**
 * Contenedor común de las pantallas del portal: mismo relleno (p-6), misma separación vertical
 * entre bloques (gap-5) y un ancho máximo por tipo de vista, para que todas se vean alineadas.
 */
export function Vista({
  ancho = 'media',
  className,
  children,
  ...resto
}: {
  ancho?: keyof typeof ANCHOS
  className?: string
  children: ReactNode
} & Omit<ComponentProps<'section'>, 'className' | 'children'>) {
  return (
    <section
      className={cn('mx-auto flex w-full flex-col gap-5 p-6', ANCHOS[ancho], className)}
      {...resto}
    >
      {children}
    </section>
  )
}

/** Título principal de una pantalla (un solo h1 por vista). */
export function TituloVista({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h1 id={id} className="text-2xl font-semibold text-bosque">
      {children}
    </h1>
  )
}

/** Enlace de regreso sobre el título (migas de pan de un nivel). */
export function Migas({ children }: { children: ReactNode }) {
  return (
    <nav aria-label="Ruta" className="-mb-2 text-sm">
      {children}
    </nav>
  )
}
