import { render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { borrarTokens } from '@/api/cliente'
import { rutas } from '@/app/rutas'
import { ProveedorSesion } from '@/app/sesion/ProveedorSesion'

const usuario = {
  id: 'u1',
  correo: 'ana@demo.savia.test',
  rol: 'nutricionista',
  nutricionista: {
    id: 'n1',
    nombres: 'Ana Demo',
    especialidad: 'Nutrición clínica',
    contacto: '999 000 111',
  },
}

/** Simula la API: sesión iniciada, totales de pacientes según el estado y las citas de hoy. */
function simularApi(citas: unknown[]) {
  const pedidas: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const { pathname, searchParams } = new URL(url)
      const ruta = pathname.replace('/api/v1/', '')
      pedidas.push(`${ruta}?${searchParams}`)
      const cuerpo =
        ruta === 'auth/renovar/'
          ? { acceso: 'a', renovacion: 'r' }
          : ruta === 'auth/yo/'
            ? usuario
            : ruta === 'pacientes/'
              ? { count: searchParams.get('estado') === 'activo' ? 12 : 3, results: [] }
              : { results: citas }
      return new Response(JSON.stringify(cuerpo), { status: 200 })
    }),
  )
  return pedidas
}

function montar() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ProveedorSesion>
        <RouterProvider router={createMemoryRouter(rutas, { initialEntries: ['/'] })} />
      </ProveedorSesion>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  localStorage.clear()
  borrarTokens()
  localStorage.setItem('savia.renovacion', 'r')
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('inicio', () => {
  it('muestra el perfil, las cifras y las citas de hoy con la edad', async () => {
    const pedidas = simularApi([
      {
        id: 'c1',
        paciente: 'p1',
        paciente_nombre: 'Rosa Prueba',
        paciente_edad: { anios: 34, meses: 2 },
        inicio: '2026-12-13T14:00:00Z',
        fin: '2026-12-13T14:30:00Z',
        nota: 'Control mensual',
        version: 1,
      },
    ])
    montar()

    expect(await screen.findByRole('heading', { name: 'Hola, Ana Demo' })).toBeInTheDocument()
    const cita = await screen.findByRole('link', { name: /Rosa Prueba · 34 años/ })
    expect(cita).toHaveAttribute('href', '/pacientes/p1')
    expect(cita).toHaveTextContent('09:00')
    expect(screen.getByRole('link', { name: /Citas de hoy/ })).toHaveTextContent('1')
    expect(screen.getByRole('link', { name: /Pacientes activos/ })).toHaveTextContent('12')
    expect(screen.getByText('Archivados').closest('div')).toHaveTextContent('3')

    const vista = screen.getByRole('region', { name: 'Hola, Ana Demo' })
    expect(within(vista).getByText('999 000 111')).toBeInTheDocument()
    expect(within(vista).getByText('Nutrición clínica')).toBeInTheDocument()
    expect(within(vista).getByRole('button', { name: /Nuevo paciente/ })).toHaveAttribute(
      'href',
      '/pacientes/nuevo',
    )
    // Las citas que se piden son solo las de un día
    const consulta = pedidas.find((p) => p.startsWith('citas/'))!
    const parametros = new URLSearchParams(consulta.split('?')[1])
    expect(parametros.get('desde')).toBe(parametros.get('hasta'))
  })

  it('sin citas lo dice', async () => {
    simularApi([])
    montar()
    expect(await screen.findByText('No tienes citas hoy.')).toBeInTheDocument()
  })
})
