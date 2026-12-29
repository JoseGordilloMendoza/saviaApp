import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NotasDeConsulta } from '@/modulos/consulta/NotaRica'

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify({ contenido_html: '', version: 1 }))),
  )
})
afterEach(() => vi.unstubAllGlobals())

describe('notas', () => {
  it('el ícono abre las dos notas en una ventana grande y Esc la cierra (FR-014)', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NotasDeConsulta pacienteId="p1" consultaId="c1" />
      </QueryClientProvider>,
    )
    const u = userEvent.setup()
    const permanente = await screen.findByRole('textbox', { name: 'Nota permanente del paciente' })
    await screen.findByRole('textbox', { name: 'Nota de esta consulta' })
    expect(screen.queryByRole('dialog')).toBeNull()

    const abrir = screen.getByRole('button', { name: 'Notas en grande' })
    await u.click(abrir)

    const ventana = screen.getByRole('dialog', { name: 'Notas' })
    expect(within(ventana).getAllByRole('textbox')).toHaveLength(2)
    // Es el mismo editor, no una copia.
    expect(within(ventana).getByRole('textbox', { name: 'Nota permanente del paciente' })).toBe(
      permanente,
    )

    // El editor real consume Esc para sus selecciones; la ventana tiene que cerrarse igual.
    permanente.addEventListener('keydown', (e) => e.preventDefault())
    permanente.focus()
    await u.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(abrir).toHaveFocus()
    expect(permanente).toBeInTheDocument()
  })
})
