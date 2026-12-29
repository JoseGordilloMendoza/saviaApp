import { render, screen, within } from '@testing-library/react'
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
const consulta = {
  id: 'c1',
  paciente: 'p1',
  numero: 2,
  fecha: '2026-12-01',
  inicio: new Date().toISOString(),
  fin: null,
  estado: 'abierta',
  duracion_segundos: null,
  grupo_etario: 'adulto',
  grupo_etario_nombre: 'Adulto',
  version: 1,
}
const g = (valor: number) => ({ valor, unidad: 'g' })
const porciento = (valor: number) => ({ valor, unidad: '%' })
const resumen = {
  consulta: { id: 'c1', numero: 2, fecha: '2026-12-01', estado: 'abierta' },
  paciente: { id: 'p1', nombres: 'Rosa', apellidos: 'Demo' },
  numero_consultas: 2,
  peso_actual: { valor: 70, unidad: 'kg' },
  cumplimiento: null,
  signos_vitales: { presion_sistolica: 120, presion_diastolica: 80, glucosa_capilar: 95 },
  diagnosticos: [],
  medicamentos: [],
  suplementos: [],
  actividad_fisica: { modo: null, nivel: null, factor: null, horas: null },
  antropometria: {
    talla: { valor: 160, unidad: 'cm' },
    cintura_medida: { valor: 80, unidad: 'cm' },
    imc: { valor: 27.3, unidad: 'kg/m²', clasificacion: 'Sobrepeso' },
    cintura: { valor: 80, unidad: 'cm', riesgo: 'aumentado' },
    porcentaje_grasa: { valor: 36, unidad: '%', clasificacion: 'Alto', provisional: true },
  },
  intervencion: {
    publicado_en: '2026-12-01T15:00:00Z',
    dias: 7,
    promedio_diario: {
      energia_kcal: { valor: 1500, unidad: 'kcal' },
      proteinas_g: g(75),
      carbohidratos_g: g(200),
      grasas_g: g(44.4),
    },
    porcentajes: {
      proteinas_g: porciento(20),
      carbohidratos_g: porciento(53.3),
      grasas_g: porciento(26.7),
    },
  },
  actividad_reciente: null,
}

beforeEach(() => {
  localStorage.clear()
  borrarTokens()
  guardarTokens({ acceso: 'a', renovacion: 'r' })
})
afterEach(() => vi.unstubAllGlobals())

describe('resumen (FR-012)', () => {
  it('muestra las medidas y la energía de la dieta una sola vez con sus macronutrientes', async () => {
    const tabla: Record<string, unknown> = {
      'GET auth/yo/': usuario,
      'POST auth/renovar/': { acceso: 'a2', renovacion: 'r2' },
      'GET consultas/c1/': consulta,
      'GET consultas/c1/resumen/': resumen,
    }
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
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ProveedorSesion>
          <RouterProvider
            router={createMemoryRouter(rutas, {
              initialEntries: ['/consulta/c1/evaluacion/resumen'],
            })}
          />
        </ProveedorSesion>
      </QueryClientProvider>,
    )

    expect(await screen.findByText('70,0 kg')).toBeInTheDocument()
    expect(screen.getByText('160,0 cm')).toBeInTheDocument()
    expect(screen.getByText('36,0 %')).toBeInTheDocument()
    const actividad = screen.getByRole('heading', { name: 'Actividad reciente' }).parentElement!
    expect(within(actividad).getByText('Sin datos')).toBeInTheDocument()
    expect(screen.getAllByText('1.500 kcal')).toHaveLength(1)
    expect(screen.getByRole('img', { name: 'Distribución de energía por macronutriente' })).toBeInTheDocument()
    const proteinas = screen.getByRole('row', { name: /Proteínas/ })
    expect(within(proteinas).getByText('75,0 g')).toBeInTheDocument()
    expect(within(proteinas).getByText('20,0 %')).toBeInTheDocument()
  })
})
