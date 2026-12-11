import type { ReactNode } from 'react'

/** Tarjeta centrada que comparten ingreso, recuperación y cambio de contraseña. */
export function MarcoAcceso({
  titulo,
  descripcion,
  children,
}: {
  titulo: string
  descripcion?: string
  children: ReactNode
}) {
  return (
    <main className="grid min-h-svh place-items-center bg-fondo p-4">
      <section className="w-full max-w-sm rounded-tarjeta border border-linea bg-white p-7 shadow-sm">
        <p className="font-heading text-2xl font-semibold text-bosque">SAVIA</p>
        <h1 className="mt-5 text-xl font-semibold text-tinta">{titulo}</h1>
        {descripcion && <p className="mt-1 text-sm text-secundario">{descripcion}</p>}
        <div className="mt-6">{children}</div>
      </section>
    </main>
  )
}

export function MensajeError({ texto }: { texto: string | null }) {
  if (!texto) return null
  return (
    <p role="alert" className="rounded-campo bg-error/10 px-3 py-2 text-sm text-error">
      {texto}
    </p>
  )
}
