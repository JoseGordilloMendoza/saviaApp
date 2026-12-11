import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/api/cliente'
import { mensajeDe } from '@/componentes/errores'
import { DialogoConflicto } from '@/guardado/DialogoConflicto'
import { IndicadorGuardado } from '@/guardado/IndicadorGuardado'
import { useGuardadoAutomatico, type Versionado } from '@/guardado/useGuardadoAutomatico'
import { useConsulta } from './useConsulta'

interface Contexto<T> {
  valor: T
  cambiar: (parcial: Partial<Omit<T, 'version'>>) => void
}

interface Props<T extends Versionado> {
  /** Segmento de la API: `consultas/{id}/<ruta>/`. */
  ruta: string
  numero: string
  titulo: string
  /** Aviso junto al título, por ejemplo «Valores provisionales». */
  aviso?: ReactNode
  etiquetasConflicto?: Partial<Record<keyof T & string, string>>
  children: (contexto: Contexto<T>) => ReactNode
}

/**
 * Pantalla de un módulo de la consulta con guardado automático (FR-056): lee `GET`, envía
 * `PATCH` con la versión a los 2 s de dejar de escribir y ofrece resolver los conflictos.
 */
export function ModuloAutoguardado<T extends Versionado>(props: Props<T>) {
  const { consultaId } = useConsulta()
  const { data, error, isPending } = useQuery({
    queryKey: ['modulo', consultaId, props.ruta],
    queryFn: () => api.get<T>(`consultas/${consultaId}/${props.ruta}/`),
    refetchOnWindowFocus: false,
  })
  if (isPending)
    return (
      <p role="status" className="p-6 text-secundario">
        Cargando…
      </p>
    )
  if (error)
    return (
      <p role="alert" className="p-6 text-error">
        {mensajeDe(error)}
      </p>
    )
  return (
    <Editor
      key={`${consultaId}-${props.ruta}`}
      consultaId={consultaId}
      servidor={data}
      {...props}
    />
  )
}

function Editor<T extends Versionado>({
  consultaId,
  servidor,
  ruta,
  numero,
  titulo,
  aviso,
  etiquetasConflicto,
  children,
}: Props<T> & { consultaId: string; servidor: T }) {
  const { valor, cambiar, estado, conflicto, resolverConflicto, mensajeError } =
    useGuardadoAutomatico<T>({
      clave: `consulta:${consultaId}:${ruta}`,
      servidor,
      guardar: (v) => api.patch<T>(`consultas/${consultaId}/${ruta}/`, v),
    })
  return (
    <section aria-labelledby="titulo-modulo" className="flex flex-col gap-5 p-6">
      <header className="flex flex-wrap items-center gap-3">
        <h2 id="titulo-modulo" className="text-xl font-semibold text-bosque">
          {numero} {titulo}
        </h2>
        {aviso}
        <IndicadorGuardado estado={estado} className="ml-auto" />
      </header>
      {mensajeError && (
        <p role="alert" className="text-sm text-error">
          {mensajeError}
        </p>
      )}
      {children({ valor, cambiar })}
      {conflicto && (
        <DialogoConflicto
          conflicto={conflicto}
          etiquetas={etiquetasConflicto}
          alElegir={resolverConflicto}
        />
      )}
    </section>
  )
}

/** Etiqueta «Provisional» con el código de la duda pendiente de la clienta. */
export function Provisional({ duda, children }: { duda: string; children?: ReactNode }) {
  return (
    <span
      title={`Valor provisional: queda pendiente la respuesta de la clienta (${duda}).`}
      className="inline-flex items-center rounded-pildora bg-crema px-2.5 py-0.5 text-xs font-medium text-tinta ring-1 ring-aji/60"
    >
      {children ?? `Provisional (${duda})`}
    </span>
  )
}

/** Convierte lo escrito en un campo numérico: vacío es «sin dato», nunca cero. */
export function aNumero(texto: string): number | null {
  const limpio = texto.trim().replace(',', '.')
  if (limpio === '') return null
  const n = Number(limpio)
  return Number.isFinite(n) ? n : null
}
