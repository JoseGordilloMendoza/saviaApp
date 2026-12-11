import { useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { ErrorApi } from '@/api/cliente'
import { rutas } from '@/app/rutas'
import { ProveedorSesion } from '@/app/sesion/ProveedorSesion'

const enrutador = createBrowserRouter(rutas)

function crearCliente() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // No se reintenta lo que el servidor ya rechazó (400, 403, 404, 409…).
        retry: (intentos, error) =>
          intentos < 2 && !(error instanceof ErrorApi && error.estado >= 400),
      },
    },
  })
}

export default function App() {
  const [cliente] = useState(crearCliente)
  return (
    <QueryClientProvider client={cliente}>
      <ProveedorSesion>
        <RouterProvider router={enrutador} />
      </ProveedorSesion>
    </QueryClientProvider>
  )
}
