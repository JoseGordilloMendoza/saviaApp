import { NavLink, Outlet } from 'react-router'
import { cn } from '@/lib/utils'
import { BASE_ESTRUCTURAS } from './Estructura'

const SECCIONES = [
  { a: 'examenes', nombre: 'Exámenes clínicos' },
  { a: 'alimentos', nombre: 'Alimentos' },
  { a: 'recetas', nombre: 'Recetas' },
  { a: 'medidas-caseras', nombre: 'Medidas caseras' },
  ...BASE_ESTRUCTURAS.map((s) => ({ a: s.ruta, nombre: s.nombre })),
]

/** Diseño de la sección «Base de datos»: pestañas y el contenido de la elegida. */
export default function MarcoBaseDatos() {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <nav
        aria-label="Base de datos"
        className="flex flex-wrap gap-1 border-b border-linea bg-white px-4 py-2"
      >
        {SECCIONES.map((s) => (
          <NavLink
            key={s.a}
            to={s.a}
            className={({ isActive }) =>
              cn(
                'flex h-9 items-center rounded-pildora px-3.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-verde',
                isActive
                  ? 'bg-salvia font-semibold text-bosque'
                  : 'text-secundario hover:bg-salvia/60',
              )
            }
          >
            {s.nombre}
          </NavLink>
        ))}
      </nav>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Outlet />
      </div>
    </div>
  )
}
