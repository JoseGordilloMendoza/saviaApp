import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  alExpirarSesion,
  api,
  borrarTokens,
  ErrorApi,
  guardarTokens,
  hayRenovacionGuardada,
  obtenerRenovacion,
  type Usuario,
} from '@/api/cliente'
import { ContextoSesion, type EstadoSesion, type Sesion } from './contexto'

interface RespuestaIngreso {
  acceso: string
  renovacion: string
  rol: string
  usuario: Usuario
}

interface Tokens {
  acceso: string
  renovacion: string
}

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const cache = useQueryClient()
  const [estado, setEstado] = useState<EstadoSesion>(() =>
    hayRenovacionGuardada() ? 'cargando' : 'anonimo',
  )
  const [usuario, setUsuario] = useState<Usuario | null>(null)

  const cerrarLocal = useCallback(() => {
    borrarTokens()
    setUsuario(null)
    setEstado('anonimo')
    cache.clear() // los datos de una cuenta nunca deben verse desde otra
  }, [cache])

  // Recupera la sesión al abrir el portal.
  useEffect(() => {
    if (estado !== 'cargando') return
    let vigente = true
    api
      .get<Usuario>('auth/yo/')
      .then((datos) => {
        if (!vigente) return
        if (datos.rol !== 'nutricionista') return cerrarLocal()
        setUsuario(datos)
        setEstado('autenticado')
      })
      .catch((error) => {
        if (!vigente) return
        // Sin conexión no se pierde la sesión: se reintenta al recargar.
        if (error instanceof ErrorApi && error.sinConexion) setEstado('anonimo')
        else cerrarLocal()
      })
    return () => {
      vigente = false
    }
  }, [estado, cerrarLocal])

  // Si la renovación falla en cualquier pantalla, se vuelve al ingreso.
  useEffect(() => alExpirarSesion(cerrarLocal), [cerrarLocal])

  const ingresar = useCallback<Sesion['ingresar']>(
    async (correo, contrasena) => {
      const datos = await api.post<RespuestaIngreso>(
        'auth/ingreso/',
        { correo, contrasena },
        { conSesion: false },
      )
      if (datos.rol !== 'nutricionista') {
        throw new ErrorApi(
          403,
          'sin_permiso',
          datos.rol === 'administrador'
            ? 'Las cuentas de administración ingresan desde el panel de administración.'
            : 'Esta cuenta ingresa desde la app del paciente.',
        )
      }
      cache.clear()
      guardarTokens(datos)
      setUsuario(datos.usuario)
      setEstado('autenticado')
    },
    [cache],
  )

  const salir = useCallback<Sesion['salir']>(async () => {
    const renovacion = obtenerRenovacion()
    try {
      if (renovacion) await api.post('auth/salir/', { renovacion })
    } catch {
      /* si no hay conexión igual se cierra aquí; el token vence solo */
    }
    cerrarLocal()
  }, [cerrarLocal])

  const cambiarContrasena = useCallback<Sesion['cambiarContrasena']>(async (actual, nueva) => {
    const tokens = await api.post<Tokens>('auth/cambiar-contrasena/', {
      contrasena_actual: actual,
      contrasena_nueva: nueva,
    })
    guardarTokens(tokens)
  }, [])

  const valor = useMemo<Sesion>(
    () => ({ estado, usuario, ingresar, salir, cambiarContrasena }),
    [estado, usuario, ingresar, salir, cambiarContrasena],
  )

  return <ContextoSesion value={valor}>{children}</ContextoSesion>
}
