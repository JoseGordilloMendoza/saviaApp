import { render, screen } from '@testing-library/react'
import App from '@/App'

describe('App', () => {
  it('muestra el nombre del sistema', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'SAVIA' })).toBeInTheDocument()
  })
})
