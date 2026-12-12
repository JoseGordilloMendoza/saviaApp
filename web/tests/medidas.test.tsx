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
const medidas = [
  {
    id: 'm1',
    nombre: 'Taza de acero al ras',
    origen: 'comun',
    version: 1,
    equivalencias: [
      {
        alimento: 'a1',
        alimento_nombre: 'Arroz blanco corriente',
        alimento_estado: 'crudo',
        gramos: 203.8,
      },
      {
        alimento: 'a2',
        alimento_nombre: 'Avena, hojuela cruda',
        alimento_estado: 'crudo',
        gramos: 84.6,
      },
    ],
  },
  { id: 'm2', nombre: 'Cucharada llena', origen: 'comun', version: 1, equivalencias: [] },
]

beforeEach(() => {
  localStorage.clear()
  borrarTokens()
  guardarTokens({ acceso: 'a', renovacion: 'r' })
  const tabla: Record<string, unknown> = {
    'GET auth/yo/': usuario,
    'POST auth/renovar/': { acceso: 'a2', renovacion: 'r2' },
    'GET medidas-caseras/': medidas,
  }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (direccion: string, init?: RequestInit) => {
      const clave = `${init?.method ?? 'GET'} ${new URL(direccion).pathname.replace('/api/v1/', '')}`
      return clave in tabla
        ? new Response(JSON.stringify(tabla[clave]))
        : new Response('{}', { status: 404 })
    }),
  )
})
afterEach(() => vi.unstubAllGlobals())

describe('medidas caseras', () => {
  it('muestra los gramos por alimento y filtra por medida o por alimento sin acentos', async () => {
    const enrutador = createMemoryRouter(rutas, {
      initialEntries: ['/base-de-datos/medidas-caseras'],
    })
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ProveedorSesion>
          <RouterProvider router={enrutador} />
        </ProveedorSesion>
      </QueryClientProvider>,
    )
    expect(await screen.findByText('Taza de acero al ras')).toBeInTheDocument()
    expect(screen.getByText('2 de 2 medidas')).toBeInTheDocument()
    expect(screen.getByText('Arroz blanco corriente')).toBeInTheDocument()
    expect(screen.getByText('203,8 g')).toBeInTheDocument()
    const u = userEvent.setup()
    await u.type(screen.getByLabelText('Buscar por medida o alimento'), 'AVENA')
    expect(screen.getByText('1 de 2 medidas')).toBeInTheDocument()
    expect(screen.queryByText('Cucharada llena')).not.toBeInTheDocument()
    expect(screen.getByText('Taza de acero al ras')).toBeInTheDocument()
  })
})
