import { render, screen } from '@testing-library/react'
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
const arroz = {
  id: 'a1',
  codigo_fuente: 'D001',
  nombre: 'Arroz blanco',
  estado: 'crudo',
  grupo: 'Cereales',
  energia_kcal: 356,
  proteinas_g: 7,
  carbohidratos_g: 78,
  carbohidratos_aproximados: false,
  grasas_g: 0.6,
  fibra_g: null,
  otros_nutrientes: {},
  medidas: [],
  porcentaje_rendimiento: null,
  factor_correccion: null,
  factor_correccion_propio: null,
  fuente: 'demo',
  origen: 'comun',
  version: 1,
}

function simular(tabla: Record<string, unknown>) {
  const llamadas: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (direccion: string, init?: RequestInit) => {
      const url = new URL(direccion)
      const clave = `${init?.method ?? 'GET'} ${url.pathname.replace('/api/v1/', '')}`
      llamadas.push(clave + url.search)
      return clave in tabla
        ? new Response(JSON.stringify(tabla[clave]))
        : new Response('{}', { status: 404 })
    }),
  )
  return llamadas
}

function renderizar() {
  const enrutador = createMemoryRouter(rutas, { initialEntries: ['/base-de-datos/alimentos'] })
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

describe('base de datos de alimentos', () => {
  it('permite guardar el rendimiento privado de un alimento común', async () => {
    const llamadas = simular({
      'GET auth/yo/': usuario,
      'GET alimentos/grupos/': [],
      'GET alimentos/': { count: 1, results: [arroz] },
      'PUT alimentos/a1/rendimiento-propio/': { porcentaje_rendimiento: 85 },
    })
    renderizar()
    await userEvent.click(await screen.findByRole('button', { name: 'Arroz blanco' }))
    const u = userEvent.setup()
    await u.type(screen.getByLabelText('Mi rendimiento (%)'), '85')
    await u.click(screen.getByRole('button', { name: 'Guardar mi rendimiento' }))
    expect(llamadas).toContain('PUT alimentos/a1/rendimiento-propio/')
  })

  it('abre el detalle de una fila de la tabla', async () => {
    simular({
      'GET auth/yo/': usuario,
      'GET alimentos/grupos/': [],
      'GET alimentos/': { count: 1, results: [arroz] },
    })
    renderizar()
    expect(await screen.findByRole('table', { name: 'Alimentos' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Arroz blanco' }))
    expect(screen.getByRole('dialog', { name: 'Arroz blanco' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar panel' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('muestra «No disponible» para los nutrientes nulos y permite poner un factor propio', async () => {
    const llamadas = simular({
      'GET auth/yo/': usuario,
      'POST auth/renovar/': { acceso: 'a2', renovacion: 'r2' },
      'GET alimentos/': { count: 1, results: [arroz] },
      'GET alimentos/grupos/': [],
      'PUT alimentos/a1/factor-propio/': { factor_correccion: 1.2 },
    })
    const enrutador = createMemoryRouter(rutas, { initialEntries: ['/base-de-datos/alimentos'] })
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ProveedorSesion>
          <RouterProvider router={enrutador} />
        </ProveedorSesion>
      </QueryClientProvider>,
    )
    expect(await screen.findByText('Arroz blanco')).toBeInTheDocument()
    const u = userEvent.setup()
    await u.click(screen.getByRole('button', { name: 'Arroz blanco' }))
    expect(screen.getByText('Fibra (g)', { selector: 'dt' }).nextElementSibling).toHaveTextContent('No disponible')
    await u.type(screen.getByLabelText('Mi factor de corrección'), '1,2')
    await u.click(screen.getByRole('button', { name: 'Guardar mi factor' }))
    expect(llamadas).toContain('PUT alimentos/a1/factor-propio/')
  })

  it('avisa que los carbohidratos son aproximados cuando la fuente solo trae los totales', async () => {
    simular({
      'GET auth/yo/': usuario,
      'POST auth/renovar/': { acceso: 'a2', renovacion: 'r2' },
      'GET alimentos/grupos/': [],
      'GET alimentos/': {
        count: 2,
        results: [
          { ...arroz, id: 'a2', nombre: 'Arroz pilado cocido', carbohidratos_aproximados: true },
          arroz,
        ],
      },
    })
    const enrutador = createMemoryRouter(rutas, { initialEntries: ['/base-de-datos/alimentos'] })
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ProveedorSesion>
          <RouterProvider router={enrutador} />
        </ProveedorSesion>
      </QueryClientProvider>,
    )
    expect(await screen.findByText('Arroz pilado cocido')).toBeInTheDocument()
    expect(screen.getAllByText('(aprox.)')).toHaveLength(1) // solo el alimento aproximado
    await userEvent.click(screen.getByRole('button', { name: 'Arroz pilado cocido' }))
    expect(screen.getAllByText(/Carbohidratos aproximados: la fuente solo trae/)).toHaveLength(1)
  })

  it('muestra otros nutrientes, medidas caseras y fuente de un alimento de la base común', async () => {
    simular({
      'GET auth/yo/': usuario,
      'POST auth/renovar/': { acceso: 'a2', renovacion: 'r2' },
      'GET alimentos/grupos/': [{ grupo: 'Cereales y derivados', total: 198 }],
      'GET alimentos/': {
        count: 1,
        results: [
          {
            ...arroz,
            fuente: 'TPCA 2023 (INS/CENAN, 11.ª ed.)',
            otros_nutrientes: {
              calcio: { valor: 236, unidad: 'mg' },
              zinc: { valor: 2.68, unidad: 'mg' },
            },
            medidas: [{ medida: 'Taza de acero al ras', gramos: 203.8 }],
          },
        ],
      },
    })
    renderizar()
    expect(await screen.findByText('Arroz blanco')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Arroz blanco' }))
    await userEvent.click(screen.getByText(/Más nutrientes y medidas caseras/))
    expect(screen.getByText('Calcio').nextElementSibling).toHaveTextContent('236 mg')
    expect(screen.getByText('Zinc').nextElementSibling).toHaveTextContent('2,68 mg')
    expect(screen.getByText('Hierro').nextElementSibling).toHaveTextContent('No disponible')
    expect(screen.getByText('Taza de acero al ras')).toBeInTheDocument()
    expect(screen.getByText('203,8 g')).toBeInTheDocument()
    expect(screen.getByText('Fuente: TPCA 2023 (INS/CENAN, 11.ª ed.)')).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Cereales y derivados (198)' })).toBeInTheDocument()
  })

  it('pagina y filtra por grupo volviendo a la primera página', async () => {
    const llamadas = simular({
      'GET auth/yo/': usuario,
      'POST auth/renovar/': { acceso: 'a2', renovacion: 'r2' },
      'GET alimentos/grupos/': [{ grupo: 'Frutas y derivados', total: 120 }],
      'GET alimentos/': { count: 120, results: [arroz] },
    })
    renderizar()
    expect(await screen.findByText('Mostrando 1–50 de 120 alimentos')).toBeInTheDocument()
    expect(screen.getByText('Página 1 de 3')).toBeInTheDocument()
    const u = userEvent.setup()
    await u.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(await screen.findByText('Mostrando 51–100 de 120 alimentos')).toBeInTheDocument()
    expect(llamadas.some((l) => l.includes('page=2'))).toBe(true)
    await u.selectOptions(screen.getByLabelText('Filtrar por grupo'), 'Frutas y derivados')
    expect(await screen.findByText('Mostrando 1–50 de 120 alimentos')).toBeInTheDocument()
    expect(
      llamadas.some((l) => l.includes('grupo=Frutas+y+derivados') && l.includes('page=1')),
    ).toBe(true)
  })
})
