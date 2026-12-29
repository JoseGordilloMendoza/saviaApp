import { render, screen, within } from '@testing-library/react'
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
function simular(tabla: Record<string, unknown>) {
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
}

function montar(ruta: string) {
  const enrutador = createMemoryRouter(rutas, { initialEntries: [ruta] })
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

describe('dietética', () => {
  it('antecedentes: el comentario aparece solo al responder «sí»', async () => {
    simular({
      'GET auth/yo/': usuario,
      'POST auth/renovar/': { acceso: 'a2', renovacion: 'r2' },
      'GET consultas/c1/': consulta,
      'GET consultas/c1/antecedentes-dieteticos/': { id: 'a1', respuestas: {}, version: 1 },
    })
    montar('/consulta/c1/dietetica/antecedentes')
    await screen.findByText('¿Tiene alergias alimentarias?')
    expect(screen.queryByLabelText('Comentario')).toBeNull()
    const grupo = screen.getByRole('group', { name: '¿Tiene alergias alimentarias?' })
    await userEvent.setup().click(within(grupo).getByLabelText('Sí'))
    expect(within(grupo).getByLabelText('Comentario')).toBeInTheDocument()
  })

  it('recordatorio: un total sin dato dice «no disponible», no cero', async () => {
    simular({
      'GET auth/yo/': usuario,
      'POST auth/renovar/': { acceso: 'a2', renovacion: 'r2' },
      'GET consultas/c1/': consulta,
      'GET consultas/c1/recordatorio/': {
        id: 'r1',
        comentario: '',
        items: [
          {
            id: 'i1',
            tiempo_comida: 'Desayuno',
            tipo: 'alimento',
            nombre: 'Té',
            cantidad_g: 100,
            porciones: null,
            nutrientes: {},
            version: 1,
          },
        ],
        totales: {
          energia_kcal: { valor: 2, unidad: 'kcal' },
          proteinas_g: { valor: 0, unidad: 'g' },
          carbohidratos_g: { valor: 0, unidad: 'g' },
          grasas_g: { valor: null, motivo: 'no_disponible' },
        },
        porcentajes: {
          proteinas_g: { valor: null, motivo: 'no_disponible' },
          carbohidratos_g: { valor: null, motivo: 'no_disponible' },
          grasas_g: { valor: null, motivo: 'no_disponible' },
        },
        version: 1,
      },
    })
    montar('/consulta/c1/dietetica/recordatorio-24h')
    expect(await screen.findByText('Té')).toBeInTheDocument()
    expect(screen.getByText(/Grasas: no disponible/)).toBeInTheDocument()
    expect(screen.getByText(/Sin gráfico/)).toBeInTheDocument()
  })

  it('frecuencia: el IAS aparece como pendiente de definición', async () => {
    simular({
      'GET auth/yo/': usuario,
      'POST auth/renovar/': { acceso: 'a2', renovacion: 'r2' },
      'GET consultas/c1/': consulta,
      'GET consultas/c1/frecuencia-consumo/': {
        id: 'f1',
        respuestas: {},
        version_estructura: '',
        ias: { valor: null, motivo: 'pendiente_definicion', pendiente: 'P-02' },
        version: 1,
      },
    })
    montar('/consulta/c1/dietetica/frecuencia-consumo')
    expect(await screen.findByText(/Pendiente de definición/)).toBeInTheDocument()
    expect(screen.getByLabelText('Lácteos: Diario')).toBeInTheDocument()
  })

  it('frecuencia: encabezados de solo texto y subgrupos antes de la fila que califica (FR-029)', async () => {
    simular({
      'GET auth/yo/': usuario,
      'POST auth/renovar/': { acceso: 'a2', renovacion: 'r2' },
      'GET consultas/c1/': consulta,
      'GET consultas/c1/frecuencia-consumo/': {
        id: 'f1',
        respuestas: {},
        version_estructura: '',
        ias: { valor: null, motivo: 'pendiente_definicion', pendiente: 'P-02' },
        version: 1,
      },
    })
    montar('/consulta/c1/dietetica/frecuencia-consumo')

    const encabezado = await screen.findByRole('columnheader', { name: '5. Carnes en general' })
    const grupo = encabezado.closest('tbody')!
    expect(within(encabezado.closest('tr')!).queryByRole('radio')).not.toBeInTheDocument()
    expect(
      within(grupo)
        .getAllByRole('rowheader')
        .map((f) => f.textContent),
    ).toEqual([
      'Carnes blancas: pollo y aves',
      'Pescado y mariscos',
      'Carnes rojas y vísceras (cuenta para el IAS)',
    ])
    expect(screen.getAllByText('(cuenta para el IAS)', { exact: false })).toHaveLength(9)
  })

  it('recordatorio: agrega una receta propia por porciones (FR-027)', async () => {
    const vacio = { valor: null, motivo: 'no_disponible' }
    const claves = ['energia_kcal', 'proteinas_g', 'carbohidratos_g', 'grasas_g']
    const sinDatos = Object.fromEntries(claves.map((k) => [k, vacio]))
    simular({
      'GET auth/yo/': usuario,
      'POST auth/renovar/': { acceso: 'a2', renovacion: 'r2' },
      'GET consultas/c1/': consulta,
      'GET consultas/c1/recordatorio/': {
        id: 'r1',
        comentario: '',
        items: [
          {
            id: 'i1',
            tiempo_comida: 'Almuerzo',
            tipo: 'receta',
            nombre: 'Guiso de lentejas',
            cantidad_g: null,
            porciones: 2,
            nutrientes: {},
            version: 1,
          },
        ],
        totales: sinDatos,
        porcentajes: sinDatos,
        version: 1,
      },
      'GET recetas/': { results: [{ id: 'rc1', nombre: 'Guiso de lentejas' }] },
      'POST consultas/c1/recordatorio/items/': {},
    })
    montar('/consulta/c1/dietetica/recordatorio-24h')
    const u = userEvent.setup()

    expect(await screen.findByText('2 porciones')).toBeInTheDocument()
    await u.selectOptions(screen.getByLabelText('Qué agregar'), 'receta')
    await u.type(screen.getByLabelText('Porciones'), '1,5')
    await u.click(await screen.findByRole('button', { name: 'Guiso de lentejas' }))

    const envio = vi
      .mocked(fetch)
      .mock.calls.find(([, init]) => init?.method === 'POST' && init.body)
    expect(JSON.parse(String(envio![1]!.body))).toEqual({
      tiempo_comida: 'Desayuno',
      tipo: 'receta',
      receta: 'rc1',
      porciones: 1.5,
    })
  })

  it('recordatorio: el centro muestra las kcal y, al enfocar un macro, su % y gramos (FR-058)', async () => {
    const cantidad = (valor: number, unidad: string) => ({ valor, unidad })
    simular({
      'GET auth/yo/': usuario,
      'POST auth/renovar/': { acceso: 'a2', renovacion: 'r2' },
      'GET consultas/c1/': consulta,
      'GET consultas/c1/recordatorio/': {
        id: 'r1',
        comentario: '',
        items: [],
        totales: {
          energia_kcal: cantidad(500, 'kcal'),
          proteinas_g: cantidad(25, 'g'),
          carbohidratos_g: cantidad(70, 'g'),
          grasas_g: cantidad(13, 'g'),
        },
        porcentajes: {
          proteinas_g: cantidad(20, '%'),
          carbohidratos_g: cantidad(56, '%'),
          grasas_g: cantidad(24, '%'),
        },
        version: 1,
      },
    })
    montar('/consulta/c1/dietetica/recordatorio-24h')
    const grafico = await screen.findByRole('img', { name: /Reparto de la energía/ })
    expect(within(grafico).getByText('500 kcal')).toBeInTheDocument()

    screen.getByRole('button', { name: /^Carbohidratos:/ }).focus()

    expect(await within(grafico).findByText('56 %')).toBeInTheDocument()
    expect(within(grafico).getByText(/70,0 g/)).toBeInTheDocument()
  })
})
