import { useCallback, useEffect, useRef, useState } from 'react'
import { ErrorApi } from '@/api/cliente'

/** Espera sin escribir antes de enviar el `PATCH` (FR-056). */
export const ESPERA_GUARDADO_MS = 2000
/** Cada cuánto se reintenta mientras no hay conexión. */
export const REINTENTO_SIN_CONEXION_MS = 15_000

const PREFIJO_BORRADOR = 'savia.borrador.'

/** Evento con el que una acción global (terminar la consulta) pide enviar todo lo pendiente. */
export const EVENTO_GUARDAR_AHORA = 'savia:guardar-ahora'

interface DetalleGuardarAhora {
  esperar: Promise<void>[]
}

/** Envía lo pendiente de todas las pantallas abiertas y espera a que termine. */
export async function guardarTodo(): Promise<void> {
  const detalle: DetalleGuardarAhora = { esperar: [] }
  window.dispatchEvent(
    new CustomEvent<DetalleGuardarAhora>(EVENTO_GUARDAR_AHORA, { detail: detalle }),
  )
  await Promise.allSettled(detalle.esperar)
}

export type EstadoGuardado =
  | 'al_dia' // nada pendiente
  | 'pendiente' // cambios esperando los 2 s
  | 'guardando'
  | 'guardado'
  | 'sin_conexion'
  | 'error'
  | 'conflicto'

/** Todo recurso editable lleva `version` (la API la exige en cada PATCH). */
export interface Versionado {
  version: number
}

export interface Conflicto<T> {
  /** Lo que la persona escribió. */
  mio: T
  /** Lo que otra edición dejó guardado en el servidor. */
  servidor: T
}

interface Opciones<T extends Versionado> {
  /** Identifica el borrador en el almacenamiento del navegador (por ejemplo `consulta:<id>:signos`). */
  clave: string
  /** Último valor leído del servidor. */
  servidor: T
  /** Envía el `PATCH` con el valor (incluida su `version`) y devuelve el recurso ya guardado. */
  guardar: (valor: T) => Promise<T>
  espera?: number
}

interface Borrador<T> {
  valor: T
  guardadoEn: string
}

// El almacenamiento del navegador puede fallar (modo privado, cuota llena): todo con try/catch.
function leerBorrador<T>(clave: string): Borrador<T> | null {
  try {
    const crudo = localStorage.getItem(PREFIJO_BORRADOR + clave)
    return crudo ? (JSON.parse(crudo) as Borrador<T>) : null
  } catch {
    return null
  }
}

function escribirBorrador<T>(clave: string, valor: T) {
  try {
    const borrador: Borrador<T> = { valor, guardadoEn: new Date().toISOString() }
    localStorage.setItem(PREFIJO_BORRADOR + clave, JSON.stringify(borrador))
  } catch {
    /* sin espacio o sin permiso: el guardado en el servidor sigue funcionando */
  }
}

function borrarBorrador(clave: string) {
  try {
    localStorage.removeItem(PREFIJO_BORRADOR + clave)
  } catch {
    /* nada que borrar */
  }
}

export function textoEstadoGuardado(estado: EstadoGuardado): string {
  switch (estado) {
    case 'pendiente':
    case 'guardando':
      return 'Guardando…'
    case 'guardado':
    case 'al_dia':
      return 'Guardado'
    case 'sin_conexion':
      return 'Sin conexión, guardado en este equipo'
    case 'conflicto':
      return 'Hay un conflicto por resolver'
    case 'error':
      return 'No se pudo guardar'
  }
}

/**
 * Guardado automático: envía los cambios 2 s después de dejar de escribir y al salir de la
 * pantalla; conserva un borrador en el equipo mientras no esté guardado y lo recupera al volver;
 * ante un 409 ofrece elegir entre las dos versiones.
 */
export function useGuardadoAutomatico<T extends Versionado>({
  clave,
  servidor,
  guardar,
  espera = ESPERA_GUARDADO_MS,
}: Opciones<T>) {
  // Se lee el borrador una sola vez, antes del primer dibujo, para no mostrar datos viejos.
  const [inicial] = useState(() => {
    const borrador = leerBorrador<T>(clave)
    const hayBorrador =
      borrador !== null && JSON.stringify(borrador.valor) !== JSON.stringify(servidor)
    return { valor: hayBorrador ? borrador.valor : servidor, restaurado: hayBorrador }
  })

  const [valor, setValor] = useState<T>(inicial.valor)
  const [estado, setEstado] = useState<EstadoGuardado>(inicial.restaurado ? 'pendiente' : 'al_dia')
  const [conflicto, setConflicto] = useState<Conflicto<T> | null>(null)
  const [mensajeError, setMensajeError] = useState<string | null>(null)

  const valorRef = useRef<T>(inicial.valor)
  const sucio = useRef(inicial.restaurado)
  const revision = useRef(0)
  const enVuelo = useRef(false)
  const hayConflicto = useRef(false)
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null)
  const guardarRef = useRef(guardar)
  const claveRef = useRef(clave)
  // `enviar` se vuelve a programar a sí mismo; se llama por referencia para no usarse antes de existir.
  const enviarRef = useRef<() => Promise<void>>(async () => {})
  useEffect(() => {
    guardarRef.current = guardar
    claveRef.current = clave
  })

  const limpiarTemporizador = () => {
    if (temporizador.current) clearTimeout(temporizador.current)
    temporizador.current = null
  }

  const enviar = useCallback(async (): Promise<void> => {
    limpiarTemporizador()
    if (!sucio.current || hayConflicto.current || enVuelo.current) return
    enVuelo.current = true
    setEstado('guardando')
    const enviado = valorRef.current
    const revisionEnviada = revision.current
    try {
      const guardado = await guardarRef.current(enviado)
      if (revision.current === revisionEnviada) {
        valorRef.current = guardado
        sucio.current = false
        borrarBorrador(claveRef.current)
        setValor(guardado)
        setEstado('guardado')
      } else {
        // La persona siguió escribiendo durante el envío: se conserva lo nuevo y se avanza la versión.
        valorRef.current = { ...valorRef.current, version: guardado.version }
        setValor(valorRef.current)
        escribirBorrador(claveRef.current, valorRef.current)
        temporizador.current = setTimeout(() => void enviarRef.current(), espera)
        setEstado('pendiente')
      }
      setMensajeError(null)
    } catch (error) {
      if (error instanceof ErrorApi && error.estado === 409 && error.codigo === 'version_vieja') {
        hayConflicto.current = true
        setConflicto({ mio: enviado, servidor: error.extra.actual as T })
        setEstado('conflicto')
      } else if (error instanceof ErrorApi && error.sinConexion) {
        escribirBorrador(claveRef.current, valorRef.current)
        temporizador.current = setTimeout(() => void enviarRef.current(), REINTENTO_SIN_CONEXION_MS)
        setEstado('sin_conexion')
      } else {
        escribirBorrador(claveRef.current, valorRef.current)
        setMensajeError(error instanceof Error ? error.message : 'No se pudo guardar.')
        setEstado('error')
      }
    } finally {
      enVuelo.current = false
    }
  }, [espera])
  useEffect(() => {
    enviarRef.current = enviar
  }, [enviar])

  const cambiar = useCallback(
    (parcial: Partial<Omit<T, 'version'>>) => {
      valorRef.current = { ...valorRef.current, ...parcial }
      revision.current += 1
      sucio.current = true
      setValor(valorRef.current)
      escribirBorrador(claveRef.current, valorRef.current)
      if (hayConflicto.current) return
      limpiarTemporizador()
      temporizador.current = setTimeout(() => void enviar(), espera)
      setEstado('pendiente')
    },
    [enviar, espera],
  )

  const resolverConflicto = useCallback(
    (eleccion: 'mio' | 'servidor') => {
      setConflicto((actual) => {
        if (!actual) return actual
        hayConflicto.current = false
        if (eleccion === 'servidor') {
          valorRef.current = actual.servidor
          sucio.current = false
          borrarBorrador(claveRef.current)
          setValor(actual.servidor)
          setEstado('guardado')
        } else {
          // Se reenvía lo escrito sobre la versión que hoy tiene el servidor.
          valorRef.current = { ...actual.mio, version: actual.servidor.version }
          revision.current += 1
          sucio.current = true
          setValor(valorRef.current)
          queueMicrotask(() => void enviar())
        }
        return null
      })
    },
    [enviar],
  )

  // Si el servidor entrega datos nuevos y no hay nada sin guardar, se muestran.
  useEffect(() => {
    if (sucio.current || hayConflicto.current || enVuelo.current) return
    valorRef.current = servidor
    setValor(servidor)
  }, [servidor])

  // Borrador recuperado: se envía sin esperar a que escriba de nuevo.
  useEffect(() => {
    if (inicial.restaurado) temporizador.current = setTimeout(() => void enviar(), espera)
    return () => limpiarTemporizador()
    // Solo al montar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Al cambiar de pantalla (o cerrar la pestaña) se envía lo pendiente.
  useEffect(() => {
    const alOcultar = () => {
      if (document.visibilityState === 'hidden') void enviar()
    }
    const alVolverLaRed = () => void enviar()
    const alPedirGuardado = (evento: Event) => {
      ;(evento as CustomEvent<DetalleGuardarAhora>).detail.esperar.push(enviar())
    }
    window.addEventListener(EVENTO_GUARDAR_AHORA, alPedirGuardado)
    document.addEventListener('visibilitychange', alOcultar)
    window.addEventListener('pagehide', alVolverLaRed)
    window.addEventListener('online', alVolverLaRed)
    return () => {
      window.removeEventListener(EVENTO_GUARDAR_AHORA, alPedirGuardado)
      document.removeEventListener('visibilitychange', alOcultar)
      window.removeEventListener('pagehide', alVolverLaRed)
      window.removeEventListener('online', alVolverLaRed)
      void enviar()
    }
  }, [enviar])

  return {
    valor,
    cambiar,
    estado,
    textoEstado: textoEstadoGuardado(estado),
    mensajeError,
    conflicto,
    resolverConflicto,
    /** Envía ya, sin esperar los 2 s (por ejemplo antes de terminar la consulta). */
    guardarAhora: enviar,
  }
}
