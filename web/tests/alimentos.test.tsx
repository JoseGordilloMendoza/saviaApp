import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { borrarTokens, guardarTokens } from '@/api/cliente'
import { rutas } from '@/app/rutas'
import { ProveedorSesion } from '@/app/sesion/ProveedorSesion'

const usuario = {
  id: 'u1',
  correo: 'a@b.pe',
  rol: 'nutricionista',
  nutricionista: { id: 'n1', nombres: 'Ana' },
}
const arroz = {
  id: 'a1',
  codigo_fuente: 'D001',
  nombre: 'Arroz blanco',
  estado: 'crudo',
  grupo: 'Cereales',
  energia_kcal: 356,
  proteinas_g: 7,
  carbohidratos_g: 78,
  grasas_g: 0.6,
  fibra_g: null,
  porcentaje_rendimiento: null,
  factor_correccion: null,
  factor_correccion_propio: null,
  fuente: 'demo',
  origen: 'comun',
  version: 1,
}

function simular(tabla: Record<string, unknown>) {
  const llamadas: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (direccion: string, init?: RequestInit) => {
      const url = new URL(direccion)
      const clave = `${init?.method ?? 'GET'} ${url.pathname.replace('/api/v1/', '')}`
      llamadas.push(clave + url.search)
      return clave in tabla
        ? new Response(JSON.stringify(tabla[clave]))
        : new Response('{}', { status: 404 })
    }),
  )
  return llamadas
}

beforeEach(() => {
  localStorage.clear()
  borrarTokens()
  guardarTokens({ acceso: 'a', renovacion: 'r' })
})
afterEach(() => vi.unstubAllGlobals())

describe('base de datos de alimentos', () => {
  it('muestra «No disponible» para los nutrientes nulos y permite poner un factor propio', async () => {
    const llamadas = simular({
      'GET auth/yo/': usuario,
      'POST auth/renovar/': { acceso: 'a2', renovacion: 'r2' },
      'GET alimentos/': { count: 1, results: [arroz] },
      'PUT alimentos/a1/factor-propio/': { factor_correccion: 1.2 },
    })
    const enrutador = createMemoryRouter(rutas, { initialEntries: ['/base-de-datos/alimentos'] })
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ProveedorSesion>
          <RouterProvider router={enrutador} />
        </ProveedorSesion>
      </QueryClientProvider>,
    )
    expect(await screen.findByText('Arroz blanco')).toBeInTheDocument()
    expect(screen.getByText('No disponible')).toBeInTheDocument() // fibra nula, no 0
    const u = userEvent.setup()
    await u.type(screen.getByLabelText('Mi factor de corrección'), '1,2')
    await u.click(screen.getByRole('button', { name: 'Guardar mi factor' }))
    expect(llamadas).toContain('PUT alimentos/a1/factor-propio/')
  })
})
