import { Navigate, Outlet, type RouteObject } from 'react-router'
import { AvisoConexion } from '@/componentes/AvisoConexion'
import { PaginaEnConstruccion } from '@/modulos/PaginaEnConstruccion'
import { PantallaSubmodulo } from '@/modulos/consulta/PantallaSubmodulo'
import { buscarModulo, primeraRuta } from '@/modulos/consulta/modulos'
import Diseno from './Diseno'
import CambiarContrasena from './sesion/CambiarContrasena'
import ConfirmarRecuperacion from './sesion/ConfirmarRecuperacion'
import Ingreso from './sesion/Ingreso'
import Recuperar from './sesion/Recuperar'
import { RutaProtegida } from './sesion/RutaProtegida'
import MarcoConsulta from '@/modulos/consulta/MarcoConsulta'

function Raiz() {
  return (
    <>
      <AvisoConexion />
      <Outlet />
    </>
  )
}

/** Rutas del portal. Se exportan como datos para poder probarlas con un enrutador en memoria. */
export const rutas: RouteObject[] = [
  {
    element: <Raiz />,
    children: [
      { path: 'ingreso', element: <Ingreso /> },
      { path: 'recuperar', element: <Recuperar /> },
      { path: 'recuperar/confirmar', element: <ConfirmarRecuperacion /> },
      {
        element: <RutaProtegida />,
        children: [
          {
            element: <Diseno />,
            children: [
              {
                index: true,
                element: (
                  <PaginaEnConstruccion
                    titulo="Inicio"
                    detalle="Aquí verás tu resumen del día cuando estén listos pacientes y agenda."
                  />
                ),
              },
              { path: 'pacientes', element: <PaginaEnConstruccion titulo="Pacientes" /> },
              { path: 'agenda', element: <PaginaEnConstruccion titulo="Agenda" /> },
              { path: 'base-de-datos', element: <PaginaEnConstruccion titulo="Base de datos" /> },
              { path: 'configuracion', element: <PaginaEnConstruccion titulo="Configuración" /> },
              { path: 'cambiar-contrasena', element: <CambiarContrasena /> },
              {
                path: 'consulta/:consultaId',
                element: <MarcoConsulta />,
                children: [
                  {
                    index: true,
                    element: <Navigate to={primeraRuta(buscarModulo('evaluacion')!)} replace />,
                  },
                  { path: ':modulo/:submodulo', element: <PantallaSubmodulo /> },
                ],
              },
              { path: '*', element: <Navigate to="/" replace /> },
            ],
          },
        ],
      },
    ],
  },
]
