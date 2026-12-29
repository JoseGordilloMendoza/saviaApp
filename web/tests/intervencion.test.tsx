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
const item = {
  id: 'i1',
  tipo: 'alimento',
  nombre: 'Arroz blanco',
  cantidad_g: 150,
  porciones: null,
  nutrientes: { energia_kcal: 195 },
  pesos: {
    neto: { valor: 150, unidad: 'g' },
    crudo: { valor: null, motivo: 'sin_factor' },
    cocido: { valor: 150, unidad: 'g' },
    medida_casera: { valor: null, motivo: 'sin_medida' },
  },
  ingredientes: [],
  version: 1,
}
const plan = {
  id: 'pl1',
  consulta: 'c1',
  numero_version: 1,
  estado: 'borrador',
  publicado_en: null,
  version: 1,
  comidas: [{ id: 'cm1', dia: 1, tiempo_comida: 'Desayuno', orden: 0, items: [item], version: 1 }],
  requerimiento: { energia_kcal: 200 },
  limites_semaforo: { inferior: 80, superior: 120 },
  por_dia: [
    {
      dia: 1,
      total: { energia_kcal: 195 },
      adecuacion: {
        energia_kcal: { valor: 97.5, unidad: '%', color: 'verde' },
        proteinas_g: { valor: null, motivo: 'sin_requerimiento' },
      },
    },
  ],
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

describe('intervención', () => {
  it.each([
    { tipo: 'alimento', nombre: 'Arroz blanco', etiqueta: 'Peso neto (g)', campo: 'cantidad_g' },
    { tipo: 'receta', nombre: 'Sopa', etiqueta: 'Porciones', campo: 'porciones' },
  ])('edita $tipo del borrador con la versión actual', async ({ tipo, nombre, etiqueta, campo }) => {
    let actual = { ...item, tipo, nombre, ...(tipo === 'receta' ? { porciones: 1 } : {}) }
    const fetchMock = vi.fn(async (direccion: string, init?: RequestInit) => {
      const ruta = new URL(direccion).pathname.replace('/api/v1/', '')
      if (ruta === 'items/i1/' && init?.method === 'PATCH') {
        actual = { ...actual, ...JSON.parse(String(init.body)), version: 2 }
        return new Response(JSON.stringify(actual))
      }
      const datos: Record<string, unknown> = {
        'auth/yo/': usuario,
        'consultas/c1/': consulta,
        'consultas/c1/planes/': [{ id: 'pl1', numero_version: 1, estado: 'borrador' }],
        'planes/pl1/': { ...plan, comidas: [{ ...plan.comidas[0], items: [actual] }] },
        'configuracion/semaforo/': { limite_inferior: 80, limite_superior: 120, version: 1 },
      }
      return ruta in datos ? new Response(JSON.stringify(datos[ruta])) : new Response('{}', { status: 404 })
    })
    vi.stubGlobal('fetch', fetchMock)
    montar('/consulta/c1/intervencion/plan-alimentacion')
    const u = userEvent.setup()
    await u.click(await screen.findByRole('button', { name: `Editar cantidad de ${nombre}` }))
    const entrada = within(screen.getByRole('form', { name: `Cantidad de ${nombre}` })).getByLabelText(etiqueta)
    await u.clear(entrada)
    await u.type(entrada, '2')
    await u.click(screen.getByRole('button', { name: 'Guardar cantidad' }))
    await vi.waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) =>
      url.endsWith('items/i1/') && init?.method === 'PATCH' &&
      init.body === JSON.stringify({ version: 1, [campo]: 2 }),
    )).toBe(true))
    await vi.waitFor(() => expect(screen.queryByRole('form', { name: `Cantidad de ${nombre}` })).toBeNull())
  })

  it('el plan muestra el semáforo con texto, «sin factor» y «sin medida» sin inventar números', async () => {
    simular({
      'GET auth/yo/': usuario,
      'POST auth/renovar/': { acceso: 'a2', renovacion: 'r2' },
      'GET consultas/c1/': consulta,
      'GET consultas/c1/planes/': [{ id: 'pl1', numero_version: 1, estado: 'borrador' }],
      'GET planes/pl1/': plan,
      'GET configuracion/semaforo/': { limite_inferior: 80, limite_superior: 120, version: 1 },
    })
    montar('/consulta/c1/intervencion/plan-alimentacion')
    expect(await screen.findByText('Arroz blanco')).toBeInTheDocument()
    expect(screen.getByText(/Adecuado/)).toBeInTheDocument()
    expect(screen.getByText('sin factor')).toBeInTheDocument()
    expect(screen.getByText('sin medida')).toBeInTheDocument()
    expect(screen.getAllByText('sin requerimiento').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Publicar para el paciente' })).toBeInTheDocument()
  })

  it('un plan publicado no se edita: solo ofrece crear una versión nueva', async () => {
    simular({
      'GET auth/yo/': usuario,
      'POST auth/renovar/': { acceso: 'a2', renovacion: 'r2' },
      'GET consultas/c1/': consulta,
      'GET consultas/c1/planes/': [{ id: 'pl1', numero_version: 1, estado: 'publicado' }],
      'GET planes/pl1/': { ...plan, estado: 'publicado' },
      'GET configuracion/semaforo/': { limite_inferior: 80, limite_superior: 120, version: 1 },
    })
    montar('/consulta/c1/intervencion/plan-alimentacion')
    await screen.findByText('Arroz blanco')
    const u = userEvent.setup()
    expect(screen.getByRole('button', { name: 'Crear versión nueva' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Quitar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Publicar para el paciente' })).toBeNull()
    await u.click(screen.getByRole('button', { name: 'Martes' }))
    expect(screen.getByText(/no tiene comidas/)).toBeInTheDocument()
  })

  it('requerimientos: sin peso dice que falta el peso, no 0', async () => {
    simular({
      'GET auth/yo/': usuario,
      'POST auth/renovar/': { acceso: 'a2', renovacion: 'r2' },
      'GET consultas/c1/': consulta,
      'GET consultas/c1/requerimiento/': {
        id: 'r1',
        energia_kcal: 2000,
        proteinas_g: 80,
        carbohidratos_g: null,
        grasas_g: null,
        agua_ml: null,
        origen: 'manual',
        por_kg: {
          proteinas_g: { valor: null, motivo: 'falta_peso' },
          carbohidratos_g: { valor: null, motivo: 'falta_peso' },
          grasas_g: { valor: null, motivo: 'falta_peso' },
        },
        version: 1,
      },
    })
    montar('/consulta/c1/intervencion/requerimientos')
    expect((await screen.findAllByText('falta el peso')).length).toBe(3)
  })
})

describe('hoja para imprimir (FR-039)', () => {
  const lunes = plan.comidas[0]
  const semana = {
    ...plan,
    comidas: [
      lunes,
      {
        ...lunes,
        id: 'cm2',
        dia: 2,
        tiempo_comida: 'Cena',
        items: [{ ...item, id: 'i2', nombre: 'Lenteja cocida' }],
      },
    ],
  }

  it('lleva toda la semana y el nombre del paciente, sin semáforo ni notas', async () => {
    simular({
      'GET auth/yo/': usuario,
      'POST auth/renovar/': { acceso: 'a2', renovacion: 'r2' },
      'GET consultas/c1/': consulta,
      'GET consultas/c1/planes/': [{ id: 'pl1', numero_version: 1, estado: 'borrador' }],
      'GET planes/pl1/': semana,
      'GET planes/pl1/impresion/': {
        paciente: 'María Quispe',
        nutricionista: 'Nutricionista Demo',
          especialidad: 'Nutrición clínica',
          contacto: 'contacto@demo.test',
        plan: semana,
      },
      'GET configuracion/semaforo/': { limite_inferior: 80, limite_superior: 120, version: 1 },
    })
    montar('/consulta/c1/intervencion/plan-alimentacion')
    const hoja = await screen.findByRole('article', { name: 'Hoja para imprimir' })
    expect(hoja.parentElement).toBe(document.body)
    expect(hoja).toHaveTextContent('María Quispe')
    expect(hoja).toHaveTextContent('Nutrición clínica')
    expect(hoja).toHaveTextContent('contacto@demo.test')
    expect(hoja).toHaveTextContent('Lunes')
    expect(hoja).toHaveTextContent('Martes')
    expect(hoja).toHaveTextContent('Lenteja cocida')
    expect(hoja).not.toHaveTextContent('Adecuado')
    expect(hoja).not.toHaveTextContent('Nota')
    expect(screen.getByRole('complementary', { name: 'Consulta' })).toHaveClass('print:hidden')
  })
})
