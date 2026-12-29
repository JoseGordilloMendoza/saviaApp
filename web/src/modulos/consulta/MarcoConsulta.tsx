import { useQuery } from '@tanstack/react-query'
import { NavLink, Outlet, useParams } from 'react-router'
import { api } from '@/api/cliente'
import { mensajeDe } from '@/componentes/errores'
import { cn } from '@/lib/utils'
import { HistorialConsultas } from './clinicos/HistorialConsultas'
import { ColumnaDerecha } from './ColumnaDerecha'
import { MenuLateral } from './MenuLateral'
import { buscarModulo, MODULOS, primeraRuta } from './modulos'
import type { Consulta } from './tipos'

/**
 * Marco de la consulta: módulos arriba, menú lateral con los submódulos del módulo activo,
 * contenido al centro y columna derecha con cronómetro y notas.
 */
export default function MarcoConsulta() {
  const { consultaId = '', modulo: rutaModulo } = useParams()
  const modulo = buscarModulo(rutaModulo) ?? MODULOS[0]
  const {
    data: consulta,
    error,
    isPending,
  } = useQuery({
    queryKey: ['consulta', consultaId],
    queryFn: () => api.get<Consulta>(`consultas/${consultaId}/`),
  })

  if (isPending) {
    return (
      <p role="status" className="p-8 text-secundario">
        Cargando la consulta…
      </p>
    )
  }
  if (error) {
    return (
      <p role="alert" className="p-8 text-error">
        {mensajeDe(error)}
      </p>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <nav
        aria-label="Módulos de la consulta"
        className="flex gap-1 border-b border-linea bg-white px-4 py-2"
      >
        {MODULOS.map((m) => (
          <NavLink
            key={m.ruta}
            to={primeraRuta(m)}
            className={cn(
              'flex h-11 items-center gap-2 rounded-pildora py-1 pr-1 pl-1 text-sm whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-verde xl:pr-3.5',
              m.ruta === modulo.ruta
                ? 'bg-salvia font-semibold text-bosque'
                : 'text-secundario hover:bg-salvia/60',
            )}
            aria-current={m.ruta === modulo.ruta ? 'page' : undefined}
            title={m.nombre}
          >
            <span
              aria-hidden
              className="grid size-9 shrink-0 place-items-center rounded-full text-white"
              style={{ backgroundColor: m.color }}
            >
              <m.icono className="size-5" />
            </span>
            {/* En pantallas angostas solo el módulo activo lleva su nombre a la vista. */}
            <span className={m.ruta === modulo.ruta ? 'pr-2.5 xl:pr-0' : 'max-xl:sr-only'}>
              {m.numero}. {m.nombre}
            </span>
          </NavLink>
        ))}
        <div className="ml-auto flex items-center">
          <HistorialConsultas />
        </div>
      </nav>
      <div className="flex min-h-0 flex-1">
        <MenuLateral modulo={modulo} />
        <div className="min-w-0 flex-1 overflow-y-auto">
          <Outlet />
        </div>
        <ColumnaDerecha consulta={consulta} />
      </div>
    </div>
  )
}
