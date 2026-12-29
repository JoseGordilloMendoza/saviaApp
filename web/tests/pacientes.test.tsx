import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { borrarTokens, guardarTokens } from '@/api/cliente'
import { rutas } from '@/app/rutas'
import { ProveedorSesion } from '@/app/sesion/ProveedorSesion'
import { aniosCumplidos, esMenorDeEdad, textoEdad } from '@/modulos/pacientes/edad'

const usuario = {
  id: 'u1',
  correo: 'ana@demo.savia.test',
  rol: 'nutricionista',
  nutricionista: { id: 'n1', nombres: 'Ana Demo' },
}
const etiquetas = [
  { id: 'e1', nombre: 'Control de peso', version: 1 },
  { id: 'e2', nombre: 'Paciente online', version: 1 },
]
const fila = {
  id: 'p1',
  nombres: 'Lucía',
  apellidos: 'Prueba',
  nombre_completo: 'Lucía Prueba',
  edad: { anios: 34, meses: 2 },
  es_menor: false,
  etiquetas: [{ id: 'e1', nombre: 'Control de peso' }],
  cumplimiento: null,
  ultima_consulta: '2026-12-01',
  estado: 'activo',
  foto_url: 'https://firmada.test/pacientes/p1.png',
}
const paciente = {
  ...fila,
  fecha_nacimiento: '1992-04-12',
  sexo: 'femenino',
  dni: '70000001',
  telefono: '999000111',
  whatsapp: '',
  correo: '',
  direccion: '',
  distrito: '',
  provincia: '',
  region: '',
  pais: '',
  motivo: 'Bajar de peso',
  anotaciones: '',
  gestante: false,
  lactancia: false,
  etiquetas: ['e1'],
  tutores: [],
  consentimiento_vigente: {
    otorgado_por: 'paciente',
    version_texto: 'borrador-1',
    fecha: '2026-12-01T10:00:00Z',
  },
  tiene_cuenta_app: false,
  ultima_consulta: null,
  version: 1,
}

type Respuesta = { estado?: number; cuerpo?: unknown }
type Tabla = Record<string, Respuesta | ((cuerpo: unknown, url: URL) => Respuesta)>

function simularApi(tabla: Tabla) {
  const llamadas: { clave: string; cuerpo: unknown; url: URL }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (direccion: string, init?: RequestInit) => {
      const url = new URL(direccion)
      const clave = `${init?.method ?? 'GET'} ${url.pathname.replace('/api/v1/', '')}`
      const cuerpo = init?.body instanceof FormData
        ? init.body
        : init?.body ? JSON.parse(String(init.body)) : undefined
      llamadas.push({ clave, cuerpo, url })
      const entrada = tabla[clave]
      if (!entrada)
        return new Response(
          JSON.stringify({ codigo: 'no_encontrado', mensaje: 'No existe', campos: {} }),
          { status: 404 },
        )
      const { estado = 200, cuerpo: salida } =
        typeof entrada === 'function' ? entrada(cuerpo, url) : entrada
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

const base: Tabla = {
  'GET auth/yo/': { cuerpo: usuario },
  'POST auth/renovar/': { cuerpo: { acceso: 'a2', renovacion: 'r2' } },
  'GET etiquetas/': { cuerpo: etiquetas },
}

beforeEach(() => {
  localStorage.clear()
  borrarTokens()
  guardarTokens({ acceso: 'a', renovacion: 'r' })
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('edad', () => {
  it('calcula años cumplidos y detecta menores', () => {
    expect(aniosCumplidos('2000-06-15', '2026-06-14')).toBe(25)
    expect(aniosCumplidos('2000-06-15', '2026-06-15')).toBe(26)
    expect(aniosCumplidos('2099-01-01', '2026-06-15')).toBeNull()
    expect(esMenorDeEdad('')).toBe(false)
  })
  it('muestra años y meses a toda edad, incluso cuando son cero', () => {
    expect(textoEdad({ anios: 3, meses: 4 })).toBe('3 años 4 meses')
    expect(textoEdad({ anios: 1, meses: 0 })).toBe('1 año 0 meses')
    expect(textoEdad({ anios: 0, meses: 1 })).toBe('0 años 1 mes')
    expect(textoEdad({ anios: 8, meses: 5 })).toBe('8 años 5 meses')
    expect(textoEdad({ anios: 34, meses: 1 })).toBe('34 años 1 mes')
  })
})

describe('listado de pacientes', () => {
  it('muestra las columnas y deja el cumplimiento como «Sin datos»', async () => {
    simularApi({
      ...base,
      'GET pacientes/': { cuerpo: { count: 1, next: null, previous: null, results: [fila] } },
    })
    montar('/pacientes')
    const tabla = await screen.findByRole('table', { name: 'Lista de pacientes' })
    const celdas = within(tabla).getAllByRole('row')[1]
    expect(within(celdas).getByRole('link', { name: /Lucía Prueba/ })).toHaveAttribute(
      'href',
      '/pacientes/p1',
    )
    expect(within(celdas).getByText('34 años 2 meses')).toBeInTheDocument()
    expect(within(celdas).getByText('Control de peso')).toBeInTheDocument()
    expect(within(celdas).getByText('Sin datos')).toBeInTheDocument()
    expect(within(celdas).getByText('01/12/2026')).toBeInTheDocument()
    expect(celdas.querySelector('img')).toHaveAttribute('src', fila.foto_url)
    expect(within(celdas).getByRole('link', { name: 'Agendar' })).toHaveAttribute(
      'href', '/agenda?paciente=p1',
    )
  })

  it('inicia consulta y permite confirmar el archivo desde el listado', async () => {
    const llamadas = simularApi({
      ...base,
      'GET pacientes/': { cuerpo: { count: 1, next: null, previous: null, results: [fila] } },
      'POST pacientes/p1/archivar/': { cuerpo: { ...fila, estado: 'archivado' } },
      'POST pacientes/p1/consultas/': { cuerpo: { id: 'c1' } },
    })
    const ruta = montar('/pacientes')
    const u = userEvent.setup()
    await u.click(await screen.findByRole('button', { name: 'Archivar' }))
    await u.click(screen.getByRole('button', { name: 'Confirmar archivo' }))
    await waitFor(() => expect(llamadas.some((l) => l.clave === 'POST pacientes/p1/archivar/')).toBe(true))
    await u.click(await screen.findByRole('button', { name: 'Iniciar consulta' }))
    await waitFor(() => expect(ruta.state.location.pathname).toBe('/consulta/c1'))
  })

  it('envía búsqueda, etiqueta y estado a la API', async () => {
    const llamadas = simularApi({
      ...base,
      'GET pacientes/': { cuerpo: { count: 1, next: null, previous: null, results: [fila] } },
    })
    montar('/pacientes')
    await screen.findByRole('table')
    const u = userEvent.setup()
    await u.type(screen.getByLabelText('Buscar'), 'luc')
    await u.selectOptions(screen.getByLabelText('Etiqueta'), 'e1')
    await u.selectOptions(screen.getByLabelText('Estado'), 'archivado')
    await waitFor(() => {
      const ultima = llamadas.filter((l) => l.clave === 'GET pacientes/').at(-1)!
      expect(ultima.url.searchParams.get('q')).toBe('luc')
      expect(ultima.url.searchParams.get('etiqueta')).toBe('e1')
      expect(ultima.url.searchParams.get('estado')).toBe('archivado')
      expect(ultima.url.searchParams.get('page')).toBe('1')
    })
  })

  it('explica cuando no hay pacientes', async () => {
    simularApi({
      ...base,
      'GET pacientes/': { cuerpo: { count: 0, next: null, previous: null, results: [] } },
    })
    montar('/pacientes')
    expect(await screen.findByText('Aún no tienes pacientes.')).toBeInTheDocument()
  })
})

describe('nuevo paciente', () => {
  async function llenarAdulto(u: ReturnType<typeof userEvent.setup>) {
    await u.type(screen.getByLabelText('Nombres'), 'Lucía')
    await u.type(screen.getByLabelText('Apellidos'), 'Prueba')
    await u.type(screen.getByLabelText('Fecha de nacimiento'), '1992-04-12')
    await u.selectOptions(screen.getByLabelText('Sexo'), 'femenino')
    await u.type(screen.getByLabelText('DNI'), '70000001')
    await u.type(screen.getByLabelText('Teléfono'), '999000111')
  }

  it('valida en pantalla antes de llamar a la API', async () => {
    const llamadas = simularApi(base)
    montar('/pacientes/nuevo')
    const u = userEvent.setup()
    await u.click(await screen.findByRole('button', { name: 'Solo guardar' }))
    expect(await screen.findByText('Escribe los nombres.')).toBeInTheDocument()
    expect(screen.getByText('Confirma el consentimiento antes de guardar.')).toBeInTheDocument()
    expect(llamadas.some((l) => l.clave === 'POST pacientes/')).toBe(false)
  })

  it('guarda un adulto con consentimiento propio y abre su expediente', async () => {
    const llamadas = simularApi({
      ...base,
      'POST pacientes/': { estado: 201, cuerpo: paciente },
      'GET pacientes/p1/': { cuerpo: paciente },
    })
    const enrutador = montar('/pacientes/nuevo')
    const u = userEvent.setup()
    await screen.findByRole('heading', { name: 'Nuevo paciente' })
    expect(screen.queryByRole('group', { name: 'Datos del tutor' })).not.toBeInTheDocument()
    await llenarAdulto(u)
    await u.click(screen.getByLabelText(/El paciente acepta el tratamiento/))
    await u.click(screen.getByRole('button', { name: 'Solo guardar' }))
    await waitFor(() => expect(enrutador.state.location.pathname).toBe('/pacientes/p1'))
    const envio = llamadas.find((l) => l.clave === 'POST pacientes/')!
    expect(envio.cuerpo).toMatchObject({
      nombres: 'Lucía',
      dni: '70000001',
      consentimiento: { otorgado_por: 'paciente' },
    })
    expect(envio.cuerpo).not.toHaveProperty('tutor')
  })

  it('pide el tutor si es menor y envía el consentimiento del tutor', async () => {
    const llamadas = simularApi({
      ...base,
      'POST pacientes/': { estado: 201, cuerpo: { ...paciente, es_menor: true } },
      'GET pacientes/p1/': { cuerpo: paciente },
    })
    montar('/pacientes/nuevo')
    const u = userEvent.setup()
    await screen.findByRole('heading', { name: 'Nuevo paciente' })
    const hoy = new Date()
    const nacimiento = `${hoy.getFullYear() - 8}-01-15`
    await u.type(screen.getByLabelText('Nombres'), 'Beto')
    await u.type(screen.getByLabelText('Apellidos'), 'Prueba')
    await u.type(screen.getByLabelText('Fecha de nacimiento'), nacimiento)
    await u.selectOptions(screen.getByLabelText('Sexo'), 'masculino')
    await u.type(screen.getByLabelText('DNI'), '70000002')
    await u.type(screen.getByLabelText('Teléfono'), '999000222')
    expect(await screen.findByRole('group', { name: 'Datos del tutor' })).toBeInTheDocument()

    await u.click(screen.getByLabelText(/Su tutor acepta/))
    await u.click(screen.getByRole('button', { name: 'Solo guardar' }))
    expect(await screen.findByText('Escribe el nombre del tutor.')).toBeInTheDocument()
    expect(llamadas.some((l) => l.clave === 'POST pacientes/')).toBe(false)

    await u.type(screen.getByLabelText('Nombres del tutor'), 'Rosa Prueba')
    await u.type(screen.getByLabelText('DNI del tutor'), '40000001')
    await u.type(screen.getByLabelText('Parentesco'), 'madre')
    await u.type(screen.getByLabelText('Teléfono del tutor'), '999111222')
    await u.click(screen.getByRole('button', { name: 'Solo guardar' }))
    await waitFor(() => expect(llamadas.some((l) => l.clave === 'POST pacientes/')).toBe(true))
    const envio = llamadas.find((l) => l.clave === 'POST pacientes/')!
    expect(envio.cuerpo).toMatchObject({
      consentimiento: { otorgado_por: 'tutor' },
      tutor: { nombres: 'Rosa Prueba', dni: '40000001', parentesco: 'madre' },
    })
  })

  it('«Iniciar consulta ahora» crea la consulta y abre su pantalla', async () => {
    const llamadas = simularApi({
      ...base,
      'POST pacientes/': { estado: 201, cuerpo: paciente },
      'POST pacientes/p1/consultas/': { estado: 201, cuerpo: { id: 'c9', paciente: 'p1' } },
      'GET consultas/c9/': {
        cuerpo: {
          id: 'c9',
          paciente: 'p1',
          numero: 1,
          fecha: '2026-12-11',
          estado: 'abierta',
          version: 1,
        },
      },
    })
    const enrutador = montar('/pacientes/nuevo')
    const u = userEvent.setup()
    await screen.findByRole('heading', { name: 'Nuevo paciente' })
    await llenarAdulto(u)
    await u.click(screen.getByLabelText(/El paciente acepta el tratamiento/))
    await u.click(screen.getByRole('button', { name: 'Iniciar consulta ahora' }))
    await waitFor(() => expect(enrutador.state.location.pathname).toMatch(/^\/consulta\/c9/))
    expect(llamadas.some((l) => l.clave === 'POST pacientes/p1/consultas/')).toBe(true)
  })

  it('muestra el DNI repetido que devuelve la API', async () => {
    simularApi({
      ...base,
      'POST pacientes/': {
        estado: 409,
        cuerpo: {
          codigo: 'dni_repetido',
          mensaje: 'Ya tienes un paciente con ese DNI.',
          campos: { dni: ['Ya tienes un paciente con ese DNI.'] },
        },
      },
    })
    montar('/pacientes/nuevo')
    const u = userEvent.setup()
    await screen.findByRole('heading', { name: 'Nuevo paciente' })
    await llenarAdulto(u)
    await u.click(screen.getByLabelText(/El paciente acepta el tratamiento/))
    await u.click(screen.getByRole('button', { name: 'Solo guardar' }))
    expect(await screen.findByText('Ya tienes un paciente con ese DNI.')).toBeInTheDocument()
  })

  it('crea una etiqueta nueva y la deja marcada', async () => {
    const llamadas = simularApi({
      ...base,
      'POST etiquetas/': { estado: 201, cuerpo: { id: 'e9', nombre: 'Deportistas', version: 1 } },
    })
    montar('/pacientes/nuevo')
    const u = userEvent.setup()
    await screen.findByRole('heading', { name: 'Nuevo paciente' })
    await u.type(screen.getByLabelText('Nombre de la etiqueta nueva'), 'Deportistas')
    await u.click(screen.getByRole('button', { name: /Crear etiqueta/ }))
    await waitFor(() =>
      expect(llamadas.find((l) => l.clave === 'POST etiquetas/')?.cuerpo).toEqual({
        nombre: 'Deportistas',
      }),
    )
    await u.click(screen.getByLabelText('Control de peso'))
    expect(screen.getByLabelText('Control de peso')).toBeChecked()
  })
})

describe('expediente', () => {
  it('guarda la foto de perfil y muestra la URL devuelta', async () => {
    let actual = { ...paciente, foto_url: '' }
    const llamadas = simularApi({
      ...base,
      'GET pacientes/p1/': () => ({ cuerpo: actual }),
      'POST pacientes/p1/foto/': () => {
        actual = { ...paciente, foto_url: 'https://firmada.test/nueva.png', version: 2 }
        return { cuerpo: actual }
      },
    })
    montar('/pacientes/p1')
    const u = userEvent.setup()
    const archivo = new File(['imagen de prueba'], 'foto.png', { type: 'image/png' })
    await u.upload(await screen.findByLabelText('Elegir foto'), archivo)
    await u.click(screen.getByRole('button', { name: 'Guardar foto' }))
    await waitFor(() => expect(llamadas.some((l) => l.clave === 'POST pacientes/p1/foto/')).toBe(true))
    const envio = llamadas.find((l) => l.clave === 'POST pacientes/p1/foto/')!.cuerpo as FormData
    expect(envio.get('archivo')).toBe(archivo)
    await waitFor(() => expect(document.querySelector('img[src="https://firmada.test/nueva.png"]')).toBeInTheDocument())
  })

  it('permite reintentar cuando falla el guardado de la foto', async () => {
    simularApi({
      ...base,
      'GET pacientes/p1/': { cuerpo: paciente },
      'POST pacientes/p1/foto/': {
        estado: 503,
        cuerpo: { codigo: 'almacenamiento_no_disponible', mensaje: 'No se pudo guardar la foto.', campos: {} },
      },
    })
    montar('/pacientes/p1')
    const u = userEvent.setup()
    await u.upload(await screen.findByLabelText('Elegir foto'), new File(['foto'], 'foto.png', { type: 'image/png' }))
    await u.click(screen.getByRole('button', { name: 'Guardar foto' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo guardar la foto.')
    expect(screen.getByRole('button', { name: 'Guardar foto' })).toBeEnabled()
  })

  it('muestra los datos y edita con la versión actual', async () => {
    const llamadas = simularApi({
      ...base,
      'GET pacientes/p1/': { cuerpo: paciente },
      'PATCH pacientes/p1/': (cuerpo) => ({
        cuerpo: { ...paciente, ...(cuerpo as object), version: 2 },
      }),
    })
    montar('/pacientes/p1')
    expect(await screen.findByRole('heading', { name: 'Lucía Prueba' })).toBeInTheDocument()
    expect(screen.getByLabelText('Nombres')).toBeDisabled()
    const u = userEvent.setup()
    await u.click(screen.getByRole('button', { name: 'Editar' }))
    const motivo = screen.getByLabelText('Motivo de consulta')
    await u.clear(motivo)
    await u.type(motivo, 'Ganar masa')
    await u.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    await waitFor(() => expect(llamadas.some((l) => l.clave === 'PATCH pacientes/p1/')).toBe(true))
    const envio = llamadas.find((l) => l.clave === 'PATCH pacientes/p1/')!
    expect(envio.cuerpo).toMatchObject({ motivo: 'Ganar masa', version: 1 })
    expect(envio.cuerpo).not.toHaveProperty('consentimiento')
    expect(envio.cuerpo).not.toHaveProperty('tutor')
    await waitFor(() => expect(screen.getByLabelText('Nombres')).toBeDisabled())
  })

  it('avisa cuando otro cambio se guardó antes', async () => {
    simularApi({
      ...base,
      'GET pacientes/p1/': { cuerpo: paciente },
      'PATCH pacientes/p1/': {
        estado: 409,
        cuerpo: { codigo: 'version_vieja', mensaje: 'Cambió.', campos: {}, version_actual: 2 },
      },
    })
    montar('/pacientes/p1')
    const u = userEvent.setup()
    await u.click(await screen.findByRole('button', { name: 'Editar' }))
    await u.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Otro cambio se guardó antes')
  })

  it('archiva con confirmación y permite restaurar', async () => {
    let estado = 'activo'
    const llamadas = simularApi({
      ...base,
      'GET pacientes/p1/': () => ({ cuerpo: { ...paciente, estado } }),
      'POST pacientes/p1/archivar/': () => {
        estado = 'archivado'
        return { cuerpo: { ...paciente, estado, version: 2 } }
      },
      'POST pacientes/p1/restaurar/': () => {
        estado = 'activo'
        return { cuerpo: { ...paciente, estado, version: 3 } }
      },
    })
    montar('/pacientes/p1')
    const u = userEvent.setup()
    await u.click(await screen.findByRole('button', { name: /Archivar paciente/ }))
    expect(llamadas.some((l) => l.clave === 'POST pacientes/p1/archivar/')).toBe(false)
    await u.click(screen.getByRole('button', { name: 'Sí, archivar' }))
    expect(await screen.findByRole('button', { name: /Restaurar paciente/ })).toBeInTheDocument()
    await u.click(screen.getByRole('button', { name: /Restaurar paciente/ }))
    expect(await screen.findByRole('button', { name: /Archivar paciente/ })).toBeInTheDocument()
  })

  it('genera la cuenta de la app y muestra la contraseña temporal una sola vez', async () => {
    // Como en la API real: al crear la cuenta cambia la versión del paciente
    let actual = paciente
    const llamadas = simularApi({
      ...base,
      'GET pacientes/p1/': () => ({ cuerpo: actual }),
      'POST pacientes/p1/cuenta-app/': () => {
        actual = { ...paciente, tiene_cuenta_app: true, version: 2 }
        return {
          estado: 201,
          cuerpo: {
            correo: 'lucia@ejemplo.test',
            rol: 'paciente',
            accion: 'creada',
            contrasena_temporal: 'Ab3dEf5hJk7m',
          },
        }
      },
    })
    montar('/pacientes/p1')
    const u = userEvent.setup()
    await u.type(await screen.findByLabelText('Correo de la cuenta'), 'lucia@ejemplo.test')
    await u.click(screen.getByRole('button', { name: /Generar cuenta/ }))
    // Sigue a la vista cuando ya llegó la versión nueva del expediente
    expect(await screen.findByRole('button', { name: /Reiniciar contraseña/ })).toBeInTheDocument()
    expect(screen.getByText('Ab3dEf5hJk7m')).toBeInTheDocument()
    expect(llamadas.find((l) => l.clave === 'POST pacientes/p1/cuenta-app/')?.cuerpo).toEqual({
      correo: 'lucia@ejemplo.test',
    })
    await u.click(screen.getByRole('button', { name: 'Ya la copié' }))
    expect(screen.queryByText('Ab3dEf5hJk7m')).not.toBeInTheDocument()
  })

  it('dice cuando el paciente no existe', async () => {
    simularApi({ ...base })
    montar('/pacientes/inexistente')
    expect(await screen.findByText('No encontramos a este paciente.')).toBeInTheDocument()
  })
})
