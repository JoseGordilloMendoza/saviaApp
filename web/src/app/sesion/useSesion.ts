import { useContext } from 'react'
import { ContextoSesion, type Sesion } from './contexto'

export function useSesion(): Sesion {
  const sesion = useContext(ContextoSesion)
  if (!sesion) throw new Error('useSesion debe usarse dentro de <ProveedorSesion>')
  return sesion
}
