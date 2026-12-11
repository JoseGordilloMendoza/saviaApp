import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  alCambiarConexion,
  alExpirarSesion,
  api,
  borrarTokens,
  ErrorApi,
  guardarTokens,
} from '@/api/cliente'

const json = (cuerpo: unknown, estado = 200) =>
  new Response(estado === 204 ? null : JSON.stringify(cuerpo), { status: estado })

beforeEach(() => {
  localStorage.clear()
  borrarTokens()
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('cliente HTTP', () => {
  it('envía el token de acceso en cada petición', async () => {
    const fetchSimulado = vi.fn(async () => json({ ok: true }))
    vi.stubGlobal('fetch', fetchSimulado)
    guardarTokens({ acceso: 'abc', renovacion: 'ren' })

    await api.get('pacientes/')
    const init = (fetchSimulado.mock.calls[0] as unknown as [string, RequestInit])[1]
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer abc')
  })

  it('con un 401 renueva el token una sola vez y repite la petición', async () => {
    guardarTokens({ acceso: 'viejo', renovacion: 'ren' })
    const fetchSimulado = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('auth/renovar/')) return json({ acceso: 'nuevo', renovacion: 'ren2' })
      const autorizacion = (init?.headers as Record<string, string>).Authorization
      return autorizacion === 'Bearer nuevo'
        ? json({ id: 1 })
        : json({ codigo: 'sin_sesion', mensaje: 'Vencido', campos: {} }, 401)
    })
    vi.stubGlobal('fetch', fetchSimulado)

    // Dos peticiones a la vez comparten una sola renovación.
    const [a, b] = await Promise.all([api.get('pacientes/'), api.get('agenda/')])
    expect(a).toEqual({ id: 1 })
    expect(b).toEqual({ id: 1 })
    const renovaciones = fetchSimulado.mock.calls.filter(([u]) =>
      String(u).endsWith('auth/renovar/'),
    )
    expect(renovaciones).toHaveLength(1)
    expect(localStorage.getItem('savia.renovacion')).toBe('ren2')
  })

  it('si la renovación falla borra la sesión y avisa a la interfaz', async () => {
    guardarTokens({ acceso: 'viejo', renovacion: 'ren' })
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ codigo: 'sin_sesion', mensaje: 'Vencido', campos: {} }, 401)),
    )
    const aviso = vi.fn()
    const baja = alExpirarSesion(aviso)

    await expect(api.get('pacientes/')).rejects.toMatchObject({ estado: 401 })
    expect(aviso).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem('savia.renovacion')).toBeNull()
    baja()
  })

  it('convierte el error de la API en un ErrorApi con campos y datos extra', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        json(
          { codigo: 'version_vieja', mensaje: 'Otro cambio…', campos: {}, version_actual: 4 },
          409,
        ),
      ),
    )
    guardarTokens({ acceso: 'a' })
    const error = await api.patch('consultas/1/', { version: 1 }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ErrorApi)
    expect(error).toMatchObject({
      estado: 409,
      codigo: 'version_vieja',
      extra: { version_actual: 4 },
    })
    expect((error as ErrorApi).esConflicto).toBe(true)
  })

  it('un corte de red se reporta como sin_conexion, sin cerrar la sesión', async () => {
    guardarTokens({ acceso: 'a', renovacion: 'ren' })
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new TypeError('fallo de red'))),
    )
    const error = await api.get('pacientes/').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ErrorApi)
    expect((error as ErrorApi).sinConexion).toBe(true)
    expect(localStorage.getItem('savia.renovacion')).toBe('ren')
  })

  it('avisa «conectando» si la API tarda más de 3 s y lo retira al responder', async () => {
    vi.useFakeTimers()
    guardarTokens({ acceso: 'a' })
    let responder!: (r: Response) => void
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>((r) => (responder = r))),
    )
    const estados: boolean[] = []
    const baja = alCambiarConexion((conectando) => estados.push(conectando))

    const pendiente = api.get('pacientes/')
    await vi.advanceTimersByTimeAsync(2999)
    expect(estados).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(estados).toEqual([true])

    responder(json({ ok: true }))
    await pendiente
    expect(estados).toEqual([true, false])
    baja()
  })

  it('una respuesta rápida nunca muestra el aviso', async () => {
    guardarTokens({ acceso: 'a' })
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ ok: true })),
    )
    const aviso = vi.fn()
    const baja = alCambiarConexion(aviso)
    await api.get('pacientes/')
    expect(aviso).not.toHaveBeenCalled()
    baja()
  })
})
