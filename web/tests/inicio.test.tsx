import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/api/cliente'
import { ContextoSesion } from '@/app/sesion/contexto'
import Inicio from '@/modulos/inicio/Inicio'

const usuario = {
  id: 'u1', correo: 'ana@demo.test', rol: 'nutricionista',
  nutricionista: { id: 'n1', nombres: 'Ana Demo' },
}
const sesion = {
  estado: 'autenticado' as const, usuario: usuario as never,
  ingresar: async () => {}, salir: async () => {}, cambiarContrasena: async () => {},
}

function montar() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={cliente}>
      <ContextoSesion.Provider value={sesion}>
        <MemoryRouter>
          <Routes>
            <Route path="/" element={<Inicio />} />
            <Route path="/agenda" element={<p>Agenda destino</p>} />
            <Route path="/pacientes" element={<p>Pacientes destino</p>} />
          </Routes>
        </MemoryRouter>
      </ContextoSesion.Provider>
    </QueryClientProvider>,
  )
}

afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers() })

describe('Inicio web', () => {
  it('saluda y muestra todas las páginas de citas del día en orden', async () => {
    vi.spyOn(api, 'get').mockImplementation(async (ruta) => {
      if (String(ruta).includes('page=2')) return {
        results: [{ id: 'c2', inicio: '2026-12-10T11:00:00-05:00', paciente_nombre: 'Luis Demo' }], next: null,
      } as never
      return {
        results: [{ id: 'c1', inicio: '2026-12-10T09:00:00-05:00', paciente_nombre: 'Eva Demo' }], next: '?page=2',
      } as never
    })
    montar()
    expect(screen.getByText(/Ana Demo/)).toBeInTheDocument()
    const lista = await screen.findByRole('list', { name: 'Citas de hoy' })
    expect(within(lista).getAllByRole('listitem').map((e) => e.textContent)).toEqual([
      expect.stringContaining('Eva Demo'), expect.stringContaining('Luis Demo'),
    ])
    expect(api.get).toHaveBeenCalledTimes(2)
    expect(String(vi.mocked(api.get).mock.calls[0][0])).toMatch(/desde=\d{4}-\d{2}-\d{2}&hasta=\d{4}-\d{2}-\d{2}/)
  })

  it('muestra carga, error y permite reintentar hasta obtener un día vacío', async () => {
    let fallar!: (e: Error) => void
    const pendiente = new Promise<never>((_, reject) => { fallar = reject })
    vi.spyOn(api, 'get').mockReturnValueOnce(pendiente).mockResolvedValueOnce({ results: [], next: null })
    montar()
    expect(screen.getByRole('status')).toHaveTextContent(/cargando/i)
    fallar(new Error('sin red'))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText(/no tienes citas para hoy/i)).toBeInTheDocument()
  })

  it.each([['Agenda', 'Agenda destino'], ['Pacientes', 'Pacientes destino']])(
    'navega a %s', async (enlace, destino) => {
      vi.spyOn(api, 'get').mockResolvedValue({ results: [], next: null })
      montar()
      await userEvent.click(screen.getByRole('link', { name: enlace }))
      await waitFor(() => expect(screen.getByText(destino)).toBeInTheDocument())
    },
  )
})
