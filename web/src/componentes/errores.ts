import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ErrorApi } from '@/api/cliente'

/** Texto que se le muestra a la persona ante cualquier error. */
export function mensajeDe(error: unknown): string {
  if (error instanceof ErrorApi) {
    if (error.sinConexion)
      return 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.'
    return error.message
  }
  return 'Ocurrió un error inesperado. Inténtalo de nuevo.'
}

/**
 * Pasa los errores por campo de la API (`campos`) al formulario.
 * Devuelve el mensaje general (errores que no son de un campo) o `null`.
 */
export function aplicarErrores<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  camposDelFormulario: readonly string[],
): string | null {
  if (!(error instanceof ErrorApi)) return mensajeDe(error)
  let general: string | null = null
  for (const [campo, mensajes] of Object.entries(error.campos)) {
    const texto = mensajes.join(' ')
    if (camposDelFormulario.includes(campo)) setError(campo as Path<T>, { message: texto })
    else general = general ? `${general} ${texto}` : texto
  }
  if (Object.keys(error.campos).length === 0) return mensajeDe(error)
  return general
}
