import { render, screen, waitFor } from '@testing-library/react'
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
const historia = {
  id: 'h1',
  motivo: '',
  antecedentes_personales: '',
  cirugias: [],
  antecedentes_familiares: [],
  condiciones: [],
  version: 1,
}

/** Guarda en `enviados` cada `PATCH` de la historia y cada condición agregada. */
function simular() {
  const enviados: { clave: string; cuerpo: Record<string, unknown> }[] = []
  const tabla: Record<string, unknown> = {
    'GET auth/yo/': usuario,
    'POST auth/renovar/': { acceso: 'a2', renovacion: 'r2' },
    'GET consultas/c1/': consulta,
    'GET consultas/c1/historia-clinica/': historia,
    'GET condiciones/': [{ id: '1', nombre: 'Anemia', tipo: 'enfermedad', propia: false }],
  }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (direccion: string, init?: RequestInit) => {
      const url = new URL(direccion)
      const clave = `${init?.method ?? 'GET'} ${url.pathname.replace('/api/v1/', '')}`
      if (init?.body && (clave.startsWith('PATCH') || clave === 'POST condiciones/')) {
        const cuerpo = JSON.parse(String(init.body))
        enviados.push({ clave, cuerpo })
        return new Response(JSON.stringify({ ...historia, ...cuerpo }))
      }
      return clave in tabla
        ? new Response(JSON.stringify(tabla[clave]))
        : new Response('{}', { status: 404 })
    }),
  )
  return enviados
}

function montar() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ProveedorSesion>
        <RouterProvider
          router={createMemoryRouter(rutas, {
            initialEntries: ['/consulta/c1/evaluacion/historia-clinica'],
          })}
        />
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

describe('historia clínica', () => {
  it('sigue el orden de FR-016', async () => {
    simular()
    montar()
    const motivo = await screen.findByLabelText('Motivo de consulta')
    const enOrden = [
      motivo,
      screen.getByRole('heading', { name: 'Cirugías previas' }),
      screen.getByLabelText('Antecedentes personales'),
      screen.getByRole('heading', { name: 'Antecedentes familiares' }),
      screen.getByRole('heading', { name: 'Condición de salud actual' }),
    ]
    for (let i = 1; i < enOrden.length; i++)
      expect(
        enOrden[i - 1].compareDocumentPosition(enOrden[i]) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
  })

  it('no envía filas incompletas y permite agregar una condición a las sugerencias', async () => {
    const enviados = simular()
    montar()
    const persona = userEvent.setup()
    await persona.click(await screen.findByRole('button', { name: 'Añadir antecedente familiar' }))
    await persona.type(screen.getByLabelText('Enfermedad'), 'Lupus')
    await persona.click(screen.getByRole('button', { name: 'Añadir condición' }))
    await persona.type(screen.getByLabelText('Condición'), 'Anemia')

    await persona.click(screen.getByRole('button', { name: 'Agregar a las sugerencias' }))
    await waitFor(() =>
      expect(enviados).toContainEqual({
        clave: 'POST condiciones/',
        cuerpo: { nombre: 'Lupus', tipo: 'enfermedad' },
      }),
    )
    const parches = () => enviados.filter((e) => e.clave.startsWith('PATCH'))
    await waitFor(() => expect(parches().length).toBeGreaterThan(0), { timeout: 4000 })
    // Falta el parentesco: el antecedente todavía no viaja.
    expect(parches().at(-1)!.cuerpo.antecedentes_familiares).toEqual([])
    expect(parches().at(-1)!.cuerpo.condiciones).toEqual([
      { condicion: 'Anemia', anio_diagnostico: null },
    ])

    await persona.selectOptions(screen.getByLabelText('Parentesco'), 'Madre')
    await waitFor(
      () =>
        expect(parches().at(-1)!.cuerpo.antecedentes_familiares).toEqual([
          { condicion: 'Lupus', parentesco: 'madre' },
        ]),
      { timeout: 4000 },
    )
  })
})
