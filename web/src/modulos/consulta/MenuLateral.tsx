import { NavLink } from 'react-router'
import { cn } from '@/lib/utils'
import type { Modulo } from './modulos'

/**
 * Menú lateral de íconos: solo muestra los submódulos del módulo activo y se despliega con
 * el nombre al pasar el cursor o al enfocarlo con el teclado.
 */
export function MenuLateral({ modulo }: { modulo: Modulo }) {
  return (
    <nav
      aria-label={`Submódulos de ${modulo.nombre}`}
      className={cn(
        'group/menu relative z-10 w-16 shrink-0 self-stretch bg-bosque/95 text-white transition-[width] duration-150',
        'hover:w-64 focus-within:w-64',
      )}
    >
      <ul className="flex flex-col gap-1 p-2">
        {modulo.submodulos.map((s) => (
          <li key={s.ruta}>
            <NavLink
              to={`${modulo.ruta}/${s.ruta}`}
              relative="route"
              title={`${s.numero} ${s.nombre}`}
              className={({ isActive }) =>
                cn(
                  'flex h-11 items-center gap-3 overflow-hidden rounded-xl px-3 text-sm whitespace-nowrap',
                  'outline-none focus-visible:ring-2 focus-visible:ring-aji',
                  isActive ? 'bg-aji text-bosque font-semibold' : 'text-white/85 hover:bg-white/10',
                )
              }
            >
              <s.icono aria-hidden className="size-6 shrink-0" />
              <span className="opacity-0 transition-opacity group-hover/menu:opacity-100 group-focus-within/menu:opacity-100">
                {s.numero} {s.nombre}
              </span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
