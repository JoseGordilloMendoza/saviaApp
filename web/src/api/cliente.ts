import type { components } from './tipos'

/** Tipos generados desde /api/esquema/ (`npm run tipos`). */
export type Usuario = components['schemas']['Usuario']

/** Base de la API, con el prefijo de versión (ver `.env.example`). */
export const URL_API: string = import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api/v1'

/** Tras este tiempo sin respuesta se avisa que el servidor se está iniciando (Render Free). */
export const ESPERA_AVISO_MS = 3000
/** Tiempo máximo de espera de una petición. Render Free puede tardar cerca de un minuto. */
export const ESPERA_MAXIMA_MS = 90_000

const CLAVE_RENOVACION = 'savia.renovacion'

/** Error de la API con el formato `{codigo, mensaje, campos}` del contrato. */
export class ErrorApi extends Error {
  readonly estado: number
  readonly codigo: string
  readonly campos: Record<string, string[]>
  readonly extra: Record<string, unknown>

  constructor(
    estado: number,
    codigo: string,
    mensaje: string,
    campos: Record<string, string[]> = {},
    extra: Record<string, unknown> = {},
  ) {
    super(mensaje)
    this.name = 'ErrorApi'
    this.estado = estado
    this.codigo = codigo
    this.campos = campos
    this.extra = extra
  }

  get esConflicto() {
    return this.estado === 409
  }
  get sinConexion() {
    return this.codigo === 'sin_conexion'
  }
}

// ---------- Almacenamiento de la sesión ----------
// El almacenamiento del navegador puede fallar (modo privado, cuota): siempre con try/catch.

let acceso: string | null = null

function leerRenovacion(): string | null {
  try {
    return localStorage.getItem(CLAVE_RENOVACION)
  } catch {
    return null
  }
}

export function guardarTokens(tokens: { acceso: string; renovacion?: string }) {
  acceso = tokens.acceso
  if (tokens.renovacion) {
    try {
      localStorage.setItem(CLAVE_RENOVACION, tokens.renovacion)
    } catch {
      /* sin almacenamiento: la sesión dura mientras la pestaña esté abierta */
    }
  }
}

export function borrarTokens() {
  acceso = null
  try {
    localStorage.removeItem(CLAVE_RENOVACION)
  } catch {
    /* nada que borrar */
  }
}

export function obtenerRenovacion() {
  return leerRenovacion()
}

export function hayRenovacionGuardada() {
  return leerRenovacion() !== null
}

// ---------- Avisos de la sesión y de la conexión ----------

type Oyente<T> = (valor: T) => void

function crearEmisor<T>() {
  const oyentes = new Set<Oyente<T>>()
  return {
    suscribir(oyente: Oyente<T>) {
      oyentes.add(oyente)
      return () => {
        oyentes.delete(oyente)
      }
    },
    emitir(valor: T) {
      oyentes.forEach((o) => o(valor))
    },
  }
}

const emisorSesion = crearEmisor<void>()
/** La sesión ya no se puede renovar: la interfaz debe volver al ingreso. */
export const alExpirarSesion = emisorSesion.suscribir

const emisorConexion = crearEmisor<boolean>()
/** `true` mientras alguna petición tarda más de 3 s: mostrar "Conectando con el servidor…". */
export const alCambiarConexion = emisorConexion.suscribir

let lentas = 0
function marcarLenta(delta: 1 | -1) {
  const antes = lentas > 0
  lentas += delta
  const ahora = lentas > 0
  if (antes !== ahora) emisorConexion.emitir(ahora)
}

// ---------- Peticiones ----------

type Metodo = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'

export interface Opciones {
  cuerpo?: unknown
  consulta?: Record<string, string | number | boolean | undefined | null>
  /** Si es `false` no adjunta el token ni intenta renovarlo (ingreso, recuperar). */
  conSesion?: boolean
  senal?: AbortSignal
}

function armarUrl(ruta: string, consulta?: Opciones['consulta']) {
  const url = new URL(`${URL_API.replace(/\/$/, '')}/${ruta.replace(/^\//, '')}`)
  for (const [clave, valor] of Object.entries(consulta ?? {})) {
    if (valor !== undefined && valor !== null && valor !== '')
      url.searchParams.set(clave, String(valor))
  }
  return url.toString()
}

async function aError(respuesta: Response): Promise<ErrorApi> {
  let datos: Record<string, unknown> = {}
  try {
    datos = await respuesta.json()
  } catch {
    /* respuesta sin cuerpo JSON */
  }
  const { codigo, mensaje, campos, ...extra } = datos as {
    codigo?: string
    mensaje?: string
    campos?: Record<string, string[]>
  } & Record<string, unknown>
  return new ErrorApi(
    respuesta.status,
    codigo ?? 'error',
    mensaje ?? 'No se pudo completar la operación.',
    campos ?? {},
    extra,
  )
}

async function enviar(metodo: Metodo, ruta: string, opciones: Opciones, token: string | null) {
  const control = new AbortController()
  const alAbortar = () => control.abort()
  opciones.senal?.addEventListener('abort', alAbortar)
  let avisado = false
  const aviso = setTimeout(() => {
    avisado = true
    marcarLenta(1)
  }, ESPERA_AVISO_MS)
  const tope = setTimeout(() => control.abort(), ESPERA_MAXIMA_MS)
  try {
    const cabeceras: Record<string, string> = { Accept: 'application/json' }
    // Un archivo (FormData) lo arma el navegador con su propio Content-Type y límite
    const esArchivo = opciones.cuerpo instanceof FormData
    if (opciones.cuerpo !== undefined && !esArchivo) cabeceras['Content-Type'] = 'application/json'
    if (token) cabeceras.Authorization = `Bearer ${token}`
    return await fetch(armarUrl(ruta, opciones.consulta), {
      method: metodo,
      headers: cabeceras,
      body:
        opciones.cuerpo === undefined
          ? undefined
          : esArchivo
            ? (opciones.cuerpo as FormData)
            : JSON.stringify(opciones.cuerpo),
      signal: control.signal,
    })
  } catch {
    throw new ErrorApi(0, 'sin_conexion', 'No hay conexión con el servidor.')
  } finally {
    clearTimeout(aviso)
    clearTimeout(tope)
    opciones.senal?.removeEventListener('abort', alAbortar)
    // Si el aviso llegó a mostrarse, se retira al terminar la petición.
    if (avisado) marcarLenta(-1)
  }
}

// Una sola renovación a la vez: las demás peticiones esperan su resultado.
let renovando: Promise<boolean> | null = null

export function renovarSesion(): Promise<boolean> {
  renovando ??= (async () => {
    const renovacion = leerRenovacion()
    if (!renovacion) return false
    try {
      const respuesta = await enviar('POST', 'auth/renovar/', { cuerpo: { renovacion } }, null)
      if (!respuesta.ok) return false
      guardarTokens((await respuesta.json()) as { acceso: string; renovacion: string })
      return true
    } catch {
      // Sin conexión no se cierra la sesión: el token sigue siendo válido.
      return false
    }
  })().finally(() => {
    renovando = null
  })
  return renovando
}

export async function solicitar<T = unknown>(
  metodo: Metodo,
  ruta: string,
  opciones: Opciones = {},
): Promise<T> {
  const conSesion = opciones.conSesion !== false
  if (conSesion && !acceso && hayRenovacionGuardada()) await renovarSesion()

  let respuesta = await enviar(metodo, ruta, opciones, conSesion ? acceso : null)

  if (respuesta.status === 401 && conSesion) {
    if (await renovarSesion()) {
      respuesta = await enviar(metodo, ruta, opciones, acceso)
    }
    if (respuesta.status === 401) {
      borrarTokens()
      emisorSesion.emitir()
    }
  }

  if (!respuesta.ok) throw await aError(respuesta)
  if (respuesta.status === 204) return undefined as T
  return (await respuesta.json()) as T
}

export const api = {
  get: <T>(ruta: string, opciones?: Opciones) => solicitar<T>('GET', ruta, opciones),
  post: <T>(ruta: string, cuerpo?: unknown, opciones?: Opciones) =>
    solicitar<T>('POST', ruta, { ...opciones, cuerpo }),
  patch: <T>(ruta: string, cuerpo: unknown, opciones?: Opciones) =>
    solicitar<T>('PATCH', ruta, { ...opciones, cuerpo }),
  put: <T>(ruta: string, cuerpo: unknown, opciones?: Opciones) =>
    solicitar<T>('PUT', ruta, { ...opciones, cuerpo }),
  eliminar: <T>(ruta: string, opciones?: Opciones) => solicitar<T>('DELETE', ruta, opciones),
}
