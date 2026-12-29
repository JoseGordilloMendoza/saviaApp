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
function simular(tabla: Record<string, unknown>) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (direccion: string, init?: RequestInit) => {
      const url = new URL(direccion)
      const clave = `${init?.method ?? 'GET'} ${url.pathname.replace('/api/v1/', '')}`
      return clave in tabla
        ? new Response(JSON.stringify(tabla[clave]))
        : new Response('{}', { status: 404 })
    }),
  )
}

function montar(ruta: string) {
  const enrutador = createMemoryRouter(rutas, { initialEntries: [ruta] })
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ProveedorSesion>
        <RouterProvider router={enrutador} />
      </ProveedorSesion>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  localStorage.clear()
  borrarTokens()
  guardarTokens({ acceso: 'a', renovacion: 'r' })
})
afterEach(() => vi.unstubAllGlobals())

function citaEn(id: string, inicio: string, fin: string) {
  return {
    id,
    paciente: 'p1',
    paciente_nombre: 'Lucía Prueba',
    paciente_edad: { anios: 33, meses: 2 },
    inicio,
    fin,
    nota: '',
    version: 1,
  }
}

describe('agenda', () => {
  it('muestra nombre y edad y avisa del cruce antes de guardar', async () => {
    const hoy = new Date()
    const d = (h: number, m = 0) =>
      new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), h, m).toISOString()
    simular({
      'GET auth/yo/': usuario,
      'POST auth/renovar/': { acceso: 'a2', renovacion: 'r2' },
      'GET citas/': { results: [citaEn('c1', d(9), d(9, 30))] },
      'GET pacientes/': { results: [{ id: 'p1', nombre_completo: 'Lucía Prueba' }] },
    })
    montar('/agenda')
    expect(await screen.findByText(/Lucía Prueba · 33 años 2 meses/)).toBeInTheDocument()
    const u = userEvent.setup()
    await u.click(screen.getByRole('button', { name: 'Nueva cita' }))
    await u.selectOptions(await screen.findByLabelText('Paciente'), 'p1')
    await u.click(screen.getByRole('button', { name: 'Guardar cita' }))
    expect(await screen.findByText(/se cruza con otra cita/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar de todos modos' })).toBeInTheDocument()
  })
})
