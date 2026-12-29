import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/api/cliente'
import Configuracion from '@/modulos/configuracion/Configuracion'

const limites = { limite_inferior: 80, limite_superior: 120, version: 3 }

function montar() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={cliente}><Configuracion /></QueryClientProvider>)
}

afterEach(() => vi.restoreAllMocks())

describe('Configuración del semáforo', () => {
  it('valida los límites y guarda con la versión leída', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(limites)
    const guardar = vi.spyOn(api, 'patch').mockResolvedValue({ ...limites, limite_inferior: 75.5, version: 4 })
    montar()
    const inferior = await screen.findByLabelText(/Límite inferior/)
    const superior = screen.getByLabelText(/Límite superior/)
    const usuario = userEvent.setup()
    await usuario.clear(inferior)
    await usuario.type(inferior, '90')
    await usuario.click(screen.getByRole('button', { name: 'Guardar límites' }))
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(guardar).not.toHaveBeenCalled()
    await usuario.clear(inferior)
    await usuario.type(inferior, '75,5')
    await usuario.clear(superior)
    await usuario.type(superior, '121')
    await usuario.click(screen.getByRole('button', { name: 'Guardar límites' }))
    await waitFor(() => expect(guardar).toHaveBeenCalledWith('configuracion/semaforo/', {
      limite_inferior: 75.5, limite_superior: 121, version: 3,
    }))
    expect(await screen.findByText('Límites guardados.')).toBeInTheDocument()
  })

  it('muestra error de carga y permite reintentar', async () => {
    vi.spyOn(api, 'get').mockRejectedValueOnce(new Error('sin red')).mockResolvedValueOnce(limites)
    montar()
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByLabelText(/Límite inferior/)).toHaveValue('80')
  })

  it('conserva la edición si falla el guardado', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(limites)
    vi.spyOn(api, 'patch').mockRejectedValue(new Error('sin red'))
    montar()
    const inferior = await screen.findByLabelText(/Límite inferior/)
    await userEvent.clear(inferior)
    await userEvent.type(inferior, '75')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar límites' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(inferior).toHaveValue('75')
  })
})
