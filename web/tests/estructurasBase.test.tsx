import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { borrarTokens, guardarTokens } from '@/api/cliente'
import { rutas } from '@/app/rutas'
import { ProveedorSesion } from '@/app/sesion/ProveedorSesion'

beforeEach(() => {
  localStorage.clear()
  guardarTokens({ acceso: 'a', renovacion: 'r' })
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
    id: 'u1', correo: 'ana@demo.test', rol: 'nutricionista',
    nutricionista: { id: 'n1', nombres: 'Ana' },
  }))))
})

afterEach(() => {
  borrarTokens()
  vi.unstubAllGlobals()
})

function montar(ruta: string) {
  const router = createMemoryRouter(rutas, { initialEntries: [ruta] })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ProveedorSesion><RouterProvider router={router} /></ProveedorSesion>
    </QueryClientProvider>,
  )
}

describe('pantallas de estructura', () => {
  it('permite recorrer las tres bases sin guardar datos', async () => {
    montar('/base-de-datos/suplementos')
    expect(await screen.findByRole('heading', { name: /Suplementos/ })).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Base de datos' })
    const u = userEvent.setup()
    for (const nombre of ['Medicamentos', 'Ejercicios físicos']) {
      await u.click(within(nav).getByRole('link', { name: nombre }))
      expect(screen.getByRole('heading', { name: new RegExp(nombre) })).toBeInTheDocument()
      expect(screen.getAllByRole('textbox').every((campo) => campo.hasAttribute('disabled'))).toBe(true)
    }
    expect(screen.getByText('En desarrollo')).toBeInTheDocument()
  })

  it('navega por catálogos y complementos con campos deshabilitados', async () => {
    montar('/catalogos')
    expect(await screen.findByRole('heading', { name: /Regímenes semanales/ })).toBeInTheDocument()
    const u = userEvent.setup()
    await u.click(within(screen.getByRole('navigation', { name: 'Catálogos' })).getByRole('link', { name: 'Tiempos de comida' }))
    expect(screen.getByRole('heading', { name: /Tiempos de comida/ })).toBeInTheDocument()
    await u.click(within(screen.getByRole('navigation', { name: 'Secciones' })).getByRole('link', { name: 'Complementos' }))
    await u.click(within(screen.getByRole('navigation', { name: 'Complementos' })).getByRole('link', { name: 'Pagos' }))
    expect(screen.getByRole('heading', { name: /Pagos/ })).toBeInTheDocument()
    expect(screen.getAllByRole('textbox').every((campo) => campo.hasAttribute('disabled'))).toBe(true)
  })
})
