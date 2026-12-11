import { Navigate, Outlet, useLocation } from 'react-router'
import { useSesion } from './useSesion'

/** Deja pasar solo a una nutricionista con sesión; si no, lleva al ingreso y recuerda a dónde iba. */
export function RutaProtegida() {
  const { estado } = useSesion()
  const ubicacion = useLocation()

  if (estado === 'cargando') {
    return (
      <div role="status" className="grid min-h-svh place-items-center text-secundario">
        Cargando…
      </div>
    )
  }
  if (estado === 'anonimo') {
    return (
      <Navigate to="/ingreso" replace state={{ desde: ubicacion.pathname + ubicacion.search }} />
    )
  }
  return <Outlet />
}
