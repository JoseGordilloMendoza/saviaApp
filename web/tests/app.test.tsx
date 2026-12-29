import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { borrarTokens } from '@/api/cliente'
import { rutas } from '@/app/rutas'
import { ProveedorSesion } from '@/app/sesion/ProveedorSesion'

const usuario = {
  id: 'u1',
  correo: 'ana@demo.savia.test',
  rol: 'nutricionista',
  nutricionista: { id: 'n1', nombres: 'Ana Demo' },
}
const consulta = {
  id: 'c1',
  paciente: 'p1',
  numero: 3,
  fecha: '2026-12-10',
  inicio: new Date().toISOString(),
  fin: null,
  estado: 'abierta',
  duracion_segundos: null,
  version: 1,
}

type Respuesta = { estado?: number; cuerpo?: unknown }
type Rutas = Record<string, Respuesta | ((cuerpo: unknown) => Respuesta)>

/** Simula la API por «MÉTODO ruta». */
function simularApi(tabla: Rutas) {
  const llamadas: { clave: string; cuerpo: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const ruta = new URL(url).pathname.replace('/api/v1/', '')
      const clave = `${init?.method ?? 'GET'} ${ruta}`
      const cuerpo = init?.body ? JSON.parse(String(init.body)) : undefined
      llamadas.push({ clave, cuerpo })
      const entrada = tabla[clave]
      if (!entrada)
        return new Response(
          JSON.stringify({ codigo: 'no_encontrado', mensaje: 'No existe', campos: {} }),
          { status: 404 },
        )
      const { estado = 200, cuerpo: salida } =
        typeof entrada === 'function' ? entrada(cuerpo) : entrada
      return new Response(estado === 204 ? null : JSON.stringify(salida ?? {}), { status: estado })
    }),
  )
  return llamadas
}

function montar(ruta: string) {
  const enrutador = createMemoryRouter(rutas, { initialEntries: [ruta] })
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={cliente}>
      <ProveedorSesion>
        <RouterProvider router={enrutador} />
      </ProveedorSesion>
    </QueryClientProvider>,
  )
  return enrutador
}

beforeEach(() => {
  localStorage.clear()
  borrarTokens()
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('sesión', () => {
  it('sin sesión, una ruta protegida lleva al ingreso', async () => {
    simularApi({})
    montar('/pacientes')
    expect(await screen.findByRole('heading', { name: 'Ingresa a tu espacio' })).toBeInTheDocument()
  })

  it('ingresa y muestra el diseño con la sección activa resaltada', async () => {
    simularApi({
      'POST auth/ingreso/': {
        cuerpo: { acceso: 'a', renovacion: 'r', rol: 'nutricionista', usuario },
      },
    })
    montar('/ingreso')
    const u = userEvent.setup()
    await u.type(screen.getByLabelText('Correo'), 'ana@demo.savia.test')
    await u.type(screen.getByLabelText('Contraseña'), 'secreta123')
    await u.click(screen.getByRole('button', { name: 'Ingresar' }))

    const barra = await screen.findByRole('navigation', { name: 'Secciones' })
    expect(
      within(barra)
        .getAllByRole('link')
        .map((l) => l.textContent),
    ).toEqual(['Inicio', 'Pacientes', 'Agenda', 'Base de datos', 'Catálogos', 'Complementos', 'Configuración'])
    expect(within(barra).getByRole('link', { name: 'Inicio' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await u.click(within(barra).getByRole('link', { name: 'Agenda' }))
    expect(within(barra).getByRole('link', { name: 'Agenda' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(within(barra).getByRole('link', { name: 'Inicio' })).not.toHaveAttribute('aria-current')
  })

  it('muestra el error de la API cuando las credenciales no sirven', async () => {
    simularApi({
      'POST auth/ingreso/': {
        estado: 401,
        cuerpo: { codigo: 'sin_sesion', mensaje: 'Correo o contraseña incorrectos.', campos: {} },
      },
    })
    montar('/ingreso')
    const u = userEvent.setup()
    await u.type(screen.getByLabelText('Correo'), 'ana@demo.savia.test')
    await u.type(screen.getByLabelText('Contraseña'), 'mala')
    await u.click(screen.getByRole('button', { name: 'Ingresar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos.')
  })

  it('no deja entrar al portal a una cuenta de paciente', async () => {
    simularApi({
      'POST auth/ingreso/': {
        cuerpo: {
          acceso: 'a',
          renovacion: 'r',
          rol: 'paciente',
          usuario: { ...usuario, rol: 'paciente' },
        },
      },
    })
    montar('/ingreso')
    const u = userEvent.setup()
    await u.type(screen.getByLabelText('Correo'), 'pac@demo.savia.test')
    await u.type(screen.getByLabelText('Contraseña'), 'secreta123')
    await u.click(screen.getByRole('button', { name: 'Ingresar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('app del paciente')
    expect(localStorage.getItem('savia.renovacion')).toBeNull()
  })

  it('al salir invalida la renovación y vuelve al ingreso', async () => {
    const llamadas = simularApi({
      'POST auth/renovar/': { cuerpo: { acceso: 'a2', renovacion: 'r2' } },
      'GET auth/yo/': { cuerpo: usuario },
      'POST auth/salir/': { estado: 204 },
    })
    localStorage.setItem('savia.renovacion', 'r1')
    montar('/')
    const u = userEvent.setup()
    await u.click(await screen.findByRole('button', { name: 'Salir' }))
    expect(await screen.findByRole('heading', { name: 'Ingresa a tu espacio' })).toBeInTheDocument()
    expect(llamadas.find((l) => l.clave === 'POST auth/salir/')?.cuerpo).toEqual({
      renovacion: 'r2',
    })
    expect(localStorage.getItem('savia.renovacion')).toBeNull()
  })
})

describe('marco de la consulta', () => {
  beforeEach(() => {
    simularApi({
      'POST auth/renovar/': { cuerpo: { acceso: 'a', renovacion: 'r' } },
      'GET auth/yo/': { cuerpo: usuario },
      'GET consultas/c1/': { cuerpo: consulta },
      'GET pacientes/p1/consultas/': {
        cuerpo: [consulta, { ...consulta, id: 'c0', numero: 2, fecha: '2026-11-05' }],
      },
      'POST consultas/c1/terminar/': {
        cuerpo: {
          ...consulta,
          estado: 'terminada',
          fin: new Date().toISOString(),
          duracion_segundos: 1500,
        },
      },
    })
    localStorage.setItem('savia.renovacion', 'r')
  })

  it('muestra solo los submódulos del módulo activo y cambia al cambiar de módulo', async () => {
    montar('/consulta/c1')
    const u = userEvent.setup()

    const menu = await screen.findByRole('navigation', { name: /Submódulos de Evaluación/ })
    expect(within(menu).getAllByRole('link')).toHaveLength(6)
    expect(within(menu).getByRole('link', { name: /1\.1 Signos vitales/ })).toBeInTheDocument()
    expect(within(menu).queryByRole('link', { name: /2\.1/ })).not.toBeInTheDocument()

    await u.click(screen.getByRole('link', { name: /2\. Física y antropométrica/ }))
    const menu2 = await screen.findByRole('navigation', { name: /Submódulos de Física/ })
    expect(within(menu2).getAllByRole('link')).toHaveLength(5)
    expect(within(menu2).queryByRole('link', { name: /1\.1/ })).not.toBeInTheDocument()
  })

  it('las pantallas sin construir se ven «En desarrollo» con los campos deshabilitados', async () => {
    montar('/consulta/c1/fisica/bioimpedancia')
    expect(await screen.findByRole('heading', { name: /2\.3 Bioimpedancia/ })).toBeInTheDocument()
    expect(screen.getAllByText('En desarrollo').length).toBeGreaterThan(0)
    for (const campo of screen.getAllByRole('textbox', { name: /Campo/ }))
      expect(campo).toBeDisabled()
  })

  it('el selector de consultas escribe las fechas como día/mes/año', async () => {
    montar('/consulta/c1/evaluacion/signos-vitales')
    expect(await screen.findByRole('option', { name: '3 · 10/12/2026' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: '2 · 05/11/2026' })).toBeInTheDocument()
  })

  it('la columna derecha muestra el cronómetro y permite terminar la consulta', async () => {
    montar('/consulta/c1/evaluacion/signos-vitales')
    const u = userEvent.setup()
    expect(await screen.findByLabelText('Tiempo transcurrido')).toBeInTheDocument()

    await u.click(screen.getByRole('button', { name: 'Terminar consulta' }))
    await u.click(screen.getByRole('button', { name: 'Sí, terminar' }))

    await waitFor(() =>
      expect(screen.getByLabelText('Duración de la consulta')).toHaveTextContent('25:00'),
    )
    expect(screen.queryByRole('button', { name: 'Terminar consulta' })).not.toBeInTheDocument()
  })

  it('una ruta de submódulo que no existe vuelve al primero del módulo', async () => {
    const enrutador = montar('/consulta/c1/dietetica/inventado')
    await waitFor(() =>
      expect(enrutador.state.location.pathname).toBe('/consulta/c1/dietetica/antecedentes'),
    )
  })
})
