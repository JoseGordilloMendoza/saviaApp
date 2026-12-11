import { createContext } from 'react'
import type { Usuario } from '@/api/cliente'

export type EstadoSesion = 'cargando' | 'anonimo' | 'autenticado'

export interface Sesion {
  estado: EstadoSesion
  usuario: Usuario | null
  ingresar: (correo: string, contrasena: string) => Promise<void>
  salir: () => Promise<void>
  /** Cambia la contraseña; la API invalida las demás sesiones y devuelve tokens nuevos. */
  cambiarContrasena: (actual: string, nueva: string) => Promise<void>
}

export const ContextoSesion = createContext<Sesion | null>(null)
