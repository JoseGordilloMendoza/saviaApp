import { render, screen, waitFor, within } from '@testing-library/react'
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
const consulta = {
  id: 'c1',
  paciente: 'p1',
  numero: 1,
  fecha: '2026-12-01',
  inicio: new Date().toISOString(),
  fin: null,
  estado: 'abierta',
  duracion_segundos: null,
  grupo_etario: 'adulto',
  grupo_etario_nombre: 'Adulto',
  version: 1,
}
const estilo = {
  id: 'e1',
  respuestas: {},
  modo: 'estandar',
  nivel: '',
  actividades: [],
  version: 1,
  calculo: {
    suma_horas: 0,
    faltan_horas: 24,
    sobran_horas: 0,
    factor: { valor: null, motivo: 'falta_nivel' },
    niveles: [
      {
        nivel: 'sedentario',
        nombre: 'Sedentario',
        descripcion: 'Menos de 2 horas de ejercicio por semana',
        factor: 1.2,
      },
    ],
    mets: [{ actividad: 'Correr', met: 9.8 }],
    provisional: true,
    pendiente: 'P-03',
  },
}

/** Guarda en `enviados` el cuerpo de cada `PATCH` del módulo. */
function simular(datos: object) {
  const enviados: Record<string, unknown>[] = []
  const tabla: Record<string, unknown> = {
    'GET auth/yo/': usuario,
    'POST auth/renovar/': { acceso: 'a2', renovacion: 'r2' },
    'GET consultas/c1/': consulta,
    'GET consultas/c1/estilo-vida/': datos,
  }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (direccion: string, init?: RequestInit) => {
      const url = new URL(direccion)
      const clave = `${init?.method ?? 'GET'} ${url.pathname.replace('/api/v1/', '')}`
      if (clave === 'PATCH consultas/c1/estilo-vida/') {
        const cuerpo = JSON.parse(String(init?.body))
        enviados.push(cuerpo)
        return new Response(JSON.stringify({ ...cuerpo, version: cuerpo.version + 1 }))
      }
      return clave in tabla
        ? new Response(JSON.stringify(tabla[clave]))
        : new Response('{}', { status: 404 })
    }),
  )
  return enviados
}

function montar() {
  const enrutador = createMemoryRouter(rutas, {
    initialEntries: ['/consulta/c1/evaluacion/estilo-de-vida'],
  })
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

describe('estilo de vida', () => {
  it('registra lo que pide FR-020 y describe cada nivel de actividad', async () => {
    const enviados = simular(estilo)
    montar()
    const persona = userEvent.setup()
    await persona.selectOptions(await screen.findByLabelText('Nivel educativo'), 'Universitario')
    await persona.selectOptions(screen.getByLabelText('Estrés (1 a 10)'), '7')
    await persona.selectOptions(screen.getByLabelText('Motivación (1 a 10)'), '9')
    const drogas = screen.getByRole('group', { name: 'Drogas' })
    await persona.type(within(drogas).getByLabelText('Frecuencia'), 'Nunca')
    expect(
      screen.getByRole('radio', { name: /Sedentario \(Menos de 2 horas.*factor 1,2/ }),
    ).toBeInTheDocument()

    await waitFor(() => expect(enviados.length).toBeGreaterThan(0), { timeout: 4000 })
    expect(enviados.at(-1)!.respuestas).toEqual({
      nivel_educativo: 'universitario',
      estres: { valor: 7 },
      motivacion: { valor: 9 },
      drogas: { frecuencia: 'Nunca' },
    })
  })

  it('actividades por horas: admite media hora y solo envía las filas completas', async () => {
    const enviados = simular({ ...estilo, modo: 'especifico' })
    montar()
    const persona = userEvent.setup()
    await persona.type(await screen.findByLabelText('Actividad 1'), 'Correr')
    expect(screen.getByText('MET 9,8')).toBeInTheDocument()
    await persona.selectOptions(screen.getByLabelText('Horas de la actividad 1'), '1.5')
    await persona.click(screen.getByRole('button', { name: 'Añadir actividad' }))
    await persona.type(screen.getByLabelText('Actividad 2'), 'Yoga')
    expect(screen.getByText(/Faltan 24/)).toBeInTheDocument()

    await waitFor(() => expect(enviados.length).toBeGreaterThan(0), { timeout: 4000 })
    expect(enviados.at(-1)!.actividades).toEqual([{ tipo: 'Correr', horas: 1.5 }])
  })
})
