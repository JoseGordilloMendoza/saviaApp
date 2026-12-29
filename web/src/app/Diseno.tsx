import { CalendarDays, Database, House, LogOut, Settings, Users, KeyRound, Library, Layers } from 'lucide-react'
import { NavLink, Outlet } from 'react-router'
import { cn } from '@/lib/utils'
import { useSesion } from './sesion/useSesion'

const SECCIONES = [
  { a: '/', nombre: 'Inicio', icono: House, fin: true },
  { a: '/pacientes', nombre: 'Pacientes', icono: Users },
  { a: '/agenda', nombre: 'Agenda', icono: CalendarDays },
  { a: '/base-de-datos', nombre: 'Base de datos', icono: Database },
  { a: '/catalogos', nombre: 'Catálogos', icono: Library },
  { a: '/complementos', nombre: 'Complementos', icono: Layers },
  { a: '/configuracion', nombre: 'Configuración', icono: Settings },
] as const

/** Diseño general del portal: barra superior oscura con la sección activa resaltada. */
export default function Diseno() {
  const { usuario, salir } = useSesion()
  const nombre = usuario?.nutricionista?.nombres ?? usuario?.correo

  return (
    <div className="flex min-h-svh flex-col bg-fondo">
      <header className="sticky top-0 z-40 flex min-h-14 items-center gap-3 bg-bosque px-4 text-white">
        <span className="font-heading text-xl font-semibold tracking-tight">SAVIA</span>
        <nav aria-label="Secciones" className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {SECCIONES.map(({ a, nombre: etiqueta, icono: Icono, ...resto }) => (
            <NavLink
              key={a}
              to={a}
              end={'fin' in resto}
              className={({ isActive }) =>
                cn(
                  'flex h-9 items-center gap-2 rounded-pildora px-3.5 text-sm whitespace-nowrap outline-none',
                  'focus-visible:ring-2 focus-visible:ring-aji',
                  isActive ? 'bg-aji font-semibold text-bosque' : 'text-white/85 hover:bg-white/10',
                )
              }
            >
              <Icono aria-hidden className="size-6" />
              {etiqueta}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-1 text-sm">
          <span className="mr-2 hidden text-white/80 sm:inline" title={usuario?.correo}>
            {nombre}
          </span>
          <NavLink
            to="/cambiar-contrasena"
            title="Cambiar contraseña"
            aria-label="Cambiar contraseña"
            className="grid size-9 place-items-center rounded-pildora text-white/85 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-aji"
          >
            <KeyRound aria-hidden className="size-5" />
          </NavLink>
          <button
            type="button"
            onClick={() => void salir()}
            title="Salir"
            aria-label="Salir"
            className="grid size-9 place-items-center rounded-pildora text-white/85 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-aji"
          >
            <LogOut aria-hidden className="size-5" />
          </button>
        </div>
      </header>
      <main className="flex min-h-0 flex-1 flex-col">
        <Outlet />
      </main>
    </div>
  )
}
