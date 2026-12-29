import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ComposicionCorporal } from '@/modulos/consulta/estructura/Modulo2'

describe('composición corporal', () => {
  it('agrupa las medidas por familia sin habilitar cálculos ni guardado', () => {
    render(<ComposicionCorporal />)
    for (const [grupo, medida] of [
      ['Perímetros', 'Cabeza'],
      ['Pliegues', 'Bicipital'],
      ['Diámetros', 'Humeral'],
    ]) {
      const campo = screen.getByRole('group', { name: grupo })
      expect(within(campo).getByLabelText(medida)).toBeDisabled()
    }
    expect(screen.getByText(/todavía no guarda datos/)).toBeInTheDocument()
  })
})
