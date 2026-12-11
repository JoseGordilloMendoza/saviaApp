import { z } from 'zod'

/** La API aplica además sus propias reglas (contraseñas comunes, solo números, etc.). */
export const contrasenaNueva = z.string().min(8, 'Usa al menos 8 caracteres.')
