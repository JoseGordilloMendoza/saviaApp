import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ErrorApi } from '@/api/cliente'
import {
  ESPERA_GUARDADO_MS,
  guardarTodo,
  REINTENTO_SIN_CONEXION_MS,
  useGuardadoAutomatico,
} from '@/guardado/useGuardadoAutomatico'

interface Signos {
  version: number
  presion: string
  glucosa: number | null
}

const CLAVE = 'consulta:abc:signos'
const BORRADOR = `savia.borrador.${CLAVE}`
const servidor: Signos = { version: 1, presion: '', glucosa: null }

function montar(guardar: (valor: Signos) => Promise<Signos>, inicial: Signos = servidor) {
  return renderHook(() =>
    useGuardadoAutomatico<Signos>({ clave: CLAVE, servidor: inicial, guardar }),
  )
}

const avanzar = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('useGuardadoAutomatico', () => {
  it('espera 2 s después de la última escritura antes de enviar', async () => {
    const guardar = vi.fn(async (v: Signos) => ({ ...v, version: v.version + 1 }))
    const { result } = montar(guardar)

    act(() => result.current.cambiar({ presion: '120' }))
    await avanzar(ESPERA_GUARDADO_MS - 1)
    expect(guardar).not.toHaveBeenCalled()
    expect(result.current.estado).toBe('pendiente')

    // Seguir escribiendo reinicia la espera: un solo envío con el último valor.
    act(() => result.current.cambiar({ presion: '120/80' }))
    await avanzar(ESPERA_GUARDADO_MS - 1)
    expect(guardar).not.toHaveBeenCalled()

    await avanzar(1)
    expect(guardar).toHaveBeenCalledTimes(1)
    expect(guardar).toHaveBeenCalledWith({ version: 1, presion: '120/80', glucosa: null })
  })

  it('pasa de «Guardando…» a «Guardado» y toma la versión nueva del servidor', async () => {
    const guardar = vi.fn(async (v: Signos) => ({ ...v, version: 7 }))
    const { result } = montar(guardar)

    act(() => result.current.cambiar({ glucosa: 95 }))
    expect(result.current.textoEstado).toBe('Guardando…')
    await avanzar(ESPERA_GUARDADO_MS)

    expect(result.current.estado).toBe('guardado')
    expect(result.current.textoEstado).toBe('Guardado')
    expect(result.current.valor.version).toBe(7)
    expect(localStorage.getItem(BORRADOR)).toBeNull()
  })

  it('guarda un borrador en el equipo al escribir y lo borra al guardar', async () => {
    const guardar = vi.fn(async (v: Signos) => ({ ...v, version: 2 }))
    const { result } = montar(guardar)

    act(() => result.current.cambiar({ presion: '110/70' }))
    const borrador = JSON.parse(localStorage.getItem(BORRADOR)!)
    expect(borrador.valor).toMatchObject({ presion: '110/70', version: 1 })

    await avanzar(ESPERA_GUARDADO_MS)
    expect(localStorage.getItem(BORRADOR)).toBeNull()
  })

  it('recupera el borrador al volver y lo envía', async () => {
    localStorage.setItem(
      BORRADOR,
      JSON.stringify({ valor: { version: 1, presion: '130/90', glucosa: 101 }, guardadoEn: 'x' }),
    )
    const guardar = vi.fn(async (v: Signos) => ({ ...v, version: 2 }))
    const { result } = montar(guardar)

    expect(result.current.valor).toMatchObject({ presion: '130/90', glucosa: 101 })
    expect(result.current.estado).toBe('pendiente')

    await avanzar(ESPERA_GUARDADO_MS)
    expect(guardar).toHaveBeenCalledWith({ version: 1, presion: '130/90', glucosa: 101 })
    expect(result.current.estado).toBe('guardado')
  })

  it('ignora un borrador igual a lo que ya tiene el servidor', () => {
    localStorage.setItem(BORRADOR, JSON.stringify({ valor: servidor, guardadoEn: 'x' }))
    const { result } = montar(vi.fn())
    expect(result.current.estado).toBe('al_dia')
  })

  it('envía al salir de la pantalla sin esperar los 2 s', async () => {
    const guardar = vi.fn(async (v: Signos) => ({ ...v, version: 2 }))
    const { result, unmount } = montar(guardar)

    act(() => result.current.cambiar({ presion: '118/76' }))
    expect(guardar).not.toHaveBeenCalled()
    unmount()
    await avanzar(0)
    expect(guardar).toHaveBeenCalledTimes(1)
    expect(guardar).toHaveBeenCalledWith({ version: 1, presion: '118/76', glucosa: null })
  })

  it('con 409 detiene el guardado y muestra ambas versiones', async () => {
    const delServidor: Signos = { version: 5, presion: '140/90', glucosa: 88 }
    const guardar = vi.fn(async () => {
      throw new ErrorApi(
        409,
        'version_vieja',
        'Otro cambio se guardó antes.',
        {},
        {
          version_actual: 5,
          actual: delServidor,
        },
      )
    })
    const { result } = montar(guardar)

    act(() => result.current.cambiar({ presion: '120/80' }))
    await avanzar(ESPERA_GUARDADO_MS)

    expect(result.current.estado).toBe('conflicto')
    expect(result.current.conflicto?.mio).toMatchObject({ presion: '120/80', version: 1 })
    expect(result.current.conflicto?.servidor).toEqual(delServidor)

    // Mientras hay conflicto no se vuelve a enviar nada.
    act(() => result.current.cambiar({ glucosa: 99 }))
    await avanzar(ESPERA_GUARDADO_MS * 2)
    expect(guardar).toHaveBeenCalledTimes(1)
  })

  it('conflicto: «conservar la mía» reenvía lo escrito sobre la versión del servidor', async () => {
    const delServidor: Signos = { version: 5, presion: '140/90', glucosa: 88 }
    const guardar = vi
      .fn<(v: Signos) => Promise<Signos>>()
      .mockRejectedValueOnce(
        new ErrorApi(409, 'version_vieja', 'x', {}, { version_actual: 5, actual: delServidor }),
      )
      .mockImplementation(async (v) => ({ ...v, version: 6 }))
    const { result } = montar(guardar)

    act(() => result.current.cambiar({ presion: '120/80' }))
    await avanzar(ESPERA_GUARDADO_MS)
    act(() => result.current.resolverConflicto('mio'))
    await avanzar(0)

    expect(guardar).toHaveBeenLastCalledWith(
      expect.objectContaining({ presion: '120/80', version: 5 }),
    )
    expect(result.current.conflicto).toBeNull()
    expect(result.current.estado).toBe('guardado')
    expect(result.current.valor.version).toBe(6)
  })

  it('conflicto: «conservar la guardada» descarta lo escrito y el borrador', async () => {
    const delServidor: Signos = { version: 5, presion: '140/90', glucosa: 88 }
    const guardar = vi.fn(async () => {
      throw new ErrorApi(409, 'version_vieja', 'x', {}, { version_actual: 5, actual: delServidor })
    })
    const { result } = montar(guardar)

    act(() => result.current.cambiar({ presion: '120/80' }))
    await avanzar(ESPERA_GUARDADO_MS)
    act(() => result.current.resolverConflicto('servidor'))

    expect(result.current.valor).toEqual(delServidor)
    expect(result.current.conflicto).toBeNull()
    expect(localStorage.getItem(BORRADOR)).toBeNull()
    expect(guardar).toHaveBeenCalledTimes(1)
  })

  it('sin conexión conserva el borrador, avisa y reintenta', async () => {
    const guardar = vi
      .fn<(v: Signos) => Promise<Signos>>()
      .mockRejectedValueOnce(new ErrorApi(0, 'sin_conexion', 'Sin conexión'))
      .mockImplementation(async (v) => ({ ...v, version: 2 }))
    const { result } = montar(guardar)

    act(() => result.current.cambiar({ glucosa: 90 }))
    await avanzar(ESPERA_GUARDADO_MS)

    expect(result.current.estado).toBe('sin_conexion')
    expect(result.current.textoEstado).toBe('Sin conexión, guardado en este equipo')
    expect(localStorage.getItem(BORRADOR)).not.toBeNull()

    await avanzar(REINTENTO_SIN_CONEXION_MS)
    expect(guardar).toHaveBeenCalledTimes(2)
    expect(result.current.estado).toBe('guardado')
    expect(localStorage.getItem(BORRADOR)).toBeNull()
  })

  it('si la persona sigue escribiendo durante el envío, no pierde lo nuevo', async () => {
    let terminar!: (v: Signos) => void
    const guardar = vi
      .fn<(v: Signos) => Promise<Signos>>()
      .mockImplementationOnce(() => new Promise<Signos>((r) => (terminar = r)))
      .mockImplementation(async (v) => ({ ...v, version: v.version + 1 }))
    const { result } = montar(guardar)

    act(() => result.current.cambiar({ presion: '120' }))
    await avanzar(ESPERA_GUARDADO_MS)
    expect(guardar).toHaveBeenCalledTimes(1)

    act(() => result.current.cambiar({ presion: '120/80' }))
    await act(async () => terminar({ version: 2, presion: '120', glucosa: null }))
    expect(result.current.valor).toMatchObject({ presion: '120/80', version: 2 })

    await avanzar(ESPERA_GUARDADO_MS)
    expect(guardar).toHaveBeenLastCalledWith({ version: 2, presion: '120/80', glucosa: null })
    expect(result.current.estado).toBe('guardado')
  })

  it('sigue funcionando si el almacenamiento del navegador falla', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('lleno', 'QuotaExceededError')
    })
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('bloqueado', 'SecurityError')
    })
    const guardar = vi.fn(async (v: Signos) => ({ ...v, version: 2 }))
    const { result } = montar(guardar)

    act(() => result.current.cambiar({ presion: '115/75' }))
    await avanzar(ESPERA_GUARDADO_MS)
    expect(result.current.estado).toBe('guardado')
  })

  it('guardarTodo envía lo pendiente y espera a que termine (antes de terminar la consulta)', async () => {
    const guardar = vi.fn(async (v: Signos) => ({ ...v, version: 2 }))
    const { result } = montar(guardar)

    act(() => result.current.cambiar({ presion: '125/85' }))
    await act(async () => {
      await guardarTodo()
    })

    expect(guardar).toHaveBeenCalledTimes(1)
    expect(result.current.estado).toBe('guardado')
  })
})
