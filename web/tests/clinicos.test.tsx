import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { borrarTokens, guardarTokens } from '@/api/cliente'
import { rutas } from '@/app/rutas'
import { ProveedorSesion } from '@/app/sesion/ProveedorSesion'
import { aNumero } from '@/modulos/consulta/clinicos/ModuloAutoguardado'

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
  const llamadas: { clave: string; cuerpo: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (direccion: string, init?: RequestInit) => {
      const url = new URL(direccion)
      const clave = `${init?.method ?? 'GET'} ${url.pathname.replace('/api/v1/', '')}`
      llamadas.push({ clave, cuerpo: init?.body ? JSON.parse(String(init.body)) : undefined })
      if (!(clave in tabla)) return new Response('{}', { status: 404 })
      return new Response(JSON.stringify(tabla[clave]), { status: 200 })
    }),
  )
  return llamadas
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

describe('módulos clínicos', () => {
  it('aNumero convierte coma decimal y deja vacío como sin dato', () => {
    expect(aNumero('5,5')).toBe(5.5)
    expect(aNumero('  ')).toBeNull()
    expect(aNumero('abc')).toBeNull()
  })

  it('signos vitales: carga y guarda con la versión a los 2 s', async () => {
    const llamadas = simular({
      'GET auth/yo/': usuario,
      'POST auth/renovar/': { acceso: 'a2', renovacion: 'r2' },
      'GET consultas/c1/': consulta,
      'GET consultas/c1/signos-vitales/': {
        id: 's1',
        presion_sistolica: 120,
        presion_diastolica: 80,
        glucosa_capilar: null,
        frecuencia_cardiaca: null,
        otros: {},
        version: 1,
      },
      'PATCH consultas/c1/signos-vitales/': {
        id: 's1',
        presion_sistolica: 120,
        presion_diastolica: 80,
        glucosa_capilar: 95,
        frecuencia_cardiaca: null,
        otros: {},
        version: 2,
      },
    })
    montar('/consulta/c1/evaluacion/signos-vitales')
    const u = userEvent.setup()
    const campo = await screen.findByLabelText('Glucosa capilar')
    await u.type(campo, '95')
    await waitFor(
      () =>
        expect(llamadas.some((l) => l.clave === 'PATCH consultas/c1/signos-vitales/')).toBe(true),
      { timeout: 4000 },
    )
    const patch = llamadas.find((l) => l.clave === 'PATCH consultas/c1/signos-vitales/')
    expect(patch?.cuerpo).toMatchObject({ glucosa_capilar: 95, version: 1 })
  })

  it('estilo de vida marca el factor como provisional', async () => {
    simular({
      'GET auth/yo/': usuario,
      'POST auth/renovar/': { acceso: 'a2', renovacion: 'r2' },
      'GET consultas/c1/': consulta,
      'GET consultas/c1/estilo-vida/': {
        id: 'e1',
        respuestas: {},
        modo: 'estandar',
        nivel: 'moderado',
        actividades: [],
        version: 1,
        calculo: {
          suma_horas: 0,
          faltan_horas: 24,
          sobran_horas: 0,
          factor: { valor: 1.55, provisional: true },
          niveles: [{ nivel: 'moderado', nombre: 'Moderado', descripcion: '', factor: 1.55 }],
          mets: [],
          provisional: true,
          pendiente: 'P-03',
        },
      },
    })
    montar('/consulta/c1/evaluacion/estilo-de-vida')
    expect(await screen.findAllByText(/Provisional \(P-03\)/)).not.toHaveLength(0)
  })

  it('mediciones: muestra el IMC provisional y avisa si el paciente no es adulto', async () => {
    const base = {
      'GET auth/yo/': usuario,
      'POST auth/renovar/': { acceso: 'a2', renovacion: 'r2' },
      'GET consultas/c1/': consulta,
    }
    const medida = {
      id: 'm1',
      talla_cm: 158.5,
      peso_actual: 68.4,
      peso_usual: null,
      peso_minimo: null,
      peso_maximo: null,
      cintura: null,
      cadera: null,
      muneca: null,
      diametro_humeral: null,
      metodo_peso_ideal: '',
      version: 1,
    }
    simular({
      ...base,
      'GET consultas/c1/mediciones/': {
        ...medida,
        calculos: {
          disponible: true,
          imc: { valor: 27.2, unidad: 'kg/m²', clasificacion: 'Sobrepeso', provisional: true },
          diferencia_peso_usual: { valor: null, motivo: 'falta_peso_usual' },
          peso_inicial: { valor: 68.4, unidad: 'kg' },
          variacion: { valor: 0, unidad: 'kg' },
          amplitud: { valor: null, motivo: 'falta_peso_maximo' },
          cintura: { valor: null, motivo: 'falta_cintura' },
          cintura_talla: { valor: null, motivo: 'falta_cintura' },
          cintura_cadera: { valor: null, motivo: 'falta_cintura' },
          complexion: { valor: null, motivo: 'falta_muneca' },
          porcentaje_grasa: {
            rfm: { valor: null, motivo: 'falta_cintura' },
            indice_antropometrico: { valor: null, motivo: 'pendiente_definicion' },
            promedio: { valor: 25, unidad: '%' },
            clasificacion: null,
            escala: [],
          },
          peso_ideal: { valor: null, motivo: 'elige_un_metodo' },
          metodos_peso_ideal: ['imc', 'grasa_ideal', 'frisancho'],
        },
      },
    })
    montar('/consulta/c1/fisica/mediciones')
    expect(await screen.findByText(/Sobrepeso/)).toBeInTheDocument()
    expect(screen.getByLabelText('Porcentaje de grasa corporal')).toHaveAttribute('value', '25')
    expect(screen.getAllByText('Provisional').length).toBeGreaterThan(0)
  })

  it('mediciones: un grupo no adulto guarda medidas pero no muestra cálculos', async () => {
    simular({
      'GET auth/yo/': usuario,
      'POST auth/renovar/': { acceso: 'a2', renovacion: 'r2' },
      'GET consultas/c1/': consulta,
      'GET consultas/c1/mediciones/': {
        id: 'm1',
        talla_cm: 120,
        peso_actual: 25,
        peso_usual: null,
        peso_minimo: null,
        peso_maximo: null,
        cintura: null,
        cadera: null,
        muneca: null,
        diametro_humeral: null,
        metodo_peso_ideal: '',
        version: 1,
        calculos: { disponible: false, motivo: 'solo_adultos' },
      },
    })
    montar('/consulta/c1/fisica/mediciones')
    expect(
      await screen.findByText(/no hay cálculos ni interpretación automáticos/),
    ).toBeInTheDocument()
  })
})
