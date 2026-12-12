import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { PanelLateral } from '@/componentes/PanelLateral'

function Ejemplo() {
  const [abierto, setAbierto] = useState(false)
  return (
    <>
      <button onClick={() => setAbierto(true)}>Agregar</button>
      <PanelLateral abierto={abierto} titulo="Nuevo dato" alCerrar={() => setAbierto(false)}>
        <label>
          Nombre
          <input />
        </label>
      </PanelLateral>
    </>
  )
}

describe('panel lateral', () => {
  it('se abre con el foco en el primer campo, se amplía y se cierra con Esc', async () => {
    const u = userEvent.setup()
    render(<Ejemplo />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await u.click(screen.getByRole('button', { name: 'Agregar' }))
    const panel = screen.getByRole('dialog', { name: 'Nuevo dato' })
    expect(screen.getByLabelText('Nombre')).toHaveFocus()

    const ampliar = screen.getByRole('button', { name: 'Ampliar panel' })
    expect(ampliar).toHaveAttribute('aria-pressed', 'false')
    await u.click(ampliar)
    expect(screen.getByRole('button', { name: 'Reducir panel' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(panel.className).toContain('48rem')

    await u.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Agregar' })).toHaveFocus()
  })

  it('se cierra con el botón Cerrar', async () => {
    const u = userEvent.setup()
    render(<Ejemplo />)
    await u.click(screen.getByRole('button', { name: 'Agregar' }))
    await u.click(screen.getByRole('button', { name: 'Cerrar panel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
