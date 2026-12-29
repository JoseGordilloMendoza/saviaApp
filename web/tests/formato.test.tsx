import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import {
  formatearCm,
  formatearDuracion,
  formatearFecha,
  formatearHora,
  formatearKcal,
  formatearKg,
  formatearNumero,
  leerNumero,
} from '@/componentes/formato'
import { textoMotivo, ValorCalculado } from '@/componentes/ValorCalculado'

describe('formato es-PE', () => {
  it('usa coma decimal, 1 decimal en kg y cm, y kcal enteras', () => {
    expect(formatearKg(70.46)).toBe('70,5 kg')
    expect(formatearKg(70)).toBe('70,0 kg')
    expect(formatearCm(165.04)).toBe('165,0 cm')
    expect(formatearKcal(1834.6)).toMatch(/^1\D?835 kcal$/)
    expect(formatearNumero(null)).toBe('—')
    expect(formatearKg(undefined)).toBe('—')
  })

  it('escribe las fechas como dd/mm/aaaa en hora de Lima', () => {
    expect(formatearFecha('2026-12-10')).toBe('10/12/2026')
    // 02:30 UTC del 11 es todavía el 10 en Lima (UTC-5)
    expect(formatearFecha('2026-12-11T02:30:00Z')).toBe('10/12/2026')
    expect(formatearHora('2026-12-11T14:05:00Z')).toBe('09:05')
    expect(formatearFecha(null)).toBe('—')
    expect(formatearFecha('no es fecha')).toBe('—')
  })

  it('formatea la duración del cronómetro', () => {
    expect(formatearDuracion(0)).toBe('00:00')
    expect(formatearDuracion(65)).toBe('01:05')
    expect(formatearDuracion(3725)).toBe('1:02:05')
    expect(formatearDuracion(-5)).toBe('00:00')
  })

  it('lee números con coma o punto', () => {
    expect(leerNumero('70,5')).toBe(70.5)
    expect(leerNumero(' 70.5 ')).toBe(70.5)
    expect(leerNumero('')).toBeNull()
    expect(leerNumero('abc')).toBeNull()
  })
})

describe('ValorCalculado', () => {
  it('muestra el número con su unidad', () => {
    render(<ValorCalculado dato={{ valor: 23.44, unidad: 'kg/m2' }} />)
    expect(screen.getByText('23,4 kg/m2')).toHaveAttribute('data-estado', 'calculado')
  })

  it('dice «Pendiente de definición» si la fórmula aún no está definida', () => {
    render(<ValorCalculado dato={{ valor: null, motivo: 'pendiente_definicion' }} />)
    expect(screen.getByText('Pendiente de definición')).toHaveAttribute('data-estado', 'pendiente')
  })

  it('dice qué dato falta del paciente', () => {
    render(<ValorCalculado dato={{ valor: null, motivo: 'falta_talla' }} />)
    const texto = screen.getByText('Falta la talla')
    expect(texto).toHaveAttribute('data-estado', 'falta-dato')
  })

  it('sin dato no inventa un número', () => {
    render(<ValorCalculado dato={undefined} />)
    expect(screen.getByText('Pendiente de definición')).toBeInTheDocument()
    expect(textoMotivo('falta algo raro')).toBe('Falta algo raro')
    expect(textoMotivo('falta_muneca')).toBe('Falta la muñeca')
    expect(textoMotivo('falta_peso_maximo')).toBe('Falta el peso máximo')
    expect(textoMotivo('elige_un_metodo')).toBe('Elige un método')
  })
})
