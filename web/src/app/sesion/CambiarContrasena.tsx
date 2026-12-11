import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Campo } from '@/componentes/Campo'
import { aplicarErrores } from '@/componentes/errores'
import { contrasenaNueva } from './esquemas'
import { MensajeError } from './MarcoAcceso'
import { useSesion } from './useSesion'

const esquema = z
  .object({
    contrasena_actual: z.string().min(1, 'Escribe tu contraseña actual.'),
    contrasena_nueva: contrasenaNueva,
    repetir: z.string(),
  })
  .refine((d) => d.contrasena_nueva === d.repetir, {
    path: ['repetir'],
    message: 'Las contraseñas no coinciden.',
  })
type Datos = z.infer<typeof esquema>

export default function CambiarContrasena() {
  const { cambiarContrasena } = useSesion()
  const [general, setGeneral] = useState<string | null>(null)
  const [listo, setListo] = useState(false)
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Datos>({ resolver: zodResolver(esquema) })

  async function enviar(datos: Datos) {
    setGeneral(null)
    setListo(false)
    try {
      await cambiarContrasena(datos.contrasena_actual, datos.contrasena_nueva)
      reset()
      setListo(true)
    } catch (error) {
      setGeneral(aplicarErrores(error, setError, ['contrasena_actual', 'contrasena_nueva']))
    }
  }

  return (
    <section className="mx-auto w-full max-w-md p-6">
      <h1 className="text-2xl font-semibold text-bosque">Cambiar contraseña</h1>
      <p className="mt-1 text-sm text-secundario">
        Al cambiarla se cierran tus sesiones en otros equipos.
      </p>
      <form onSubmit={handleSubmit(enviar)} noValidate className="mt-6 flex flex-col gap-4">
        <Campo
          etiqueta="Contraseña actual"
          type="password"
          autoComplete="current-password"
          error={errors.contrasena_actual?.message}
          {...register('contrasena_actual')}
        />
        <Campo
          etiqueta="Contraseña nueva"
          type="password"
          autoComplete="new-password"
          error={errors.contrasena_nueva?.message}
          {...register('contrasena_nueva')}
        />
        <Campo
          etiqueta="Repite la contraseña nueva"
          type="password"
          autoComplete="new-password"
          error={errors.repetir?.message}
          {...register('repetir')}
        />
        <MensajeError texto={general} />
        {listo && (
          <p role="status" className="rounded-campo bg-ok/10 px-3 py-2 text-sm text-ok">
            Contraseña actualizada.
          </p>
        )}
        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting ? 'Guardando…' : 'Guardar contraseña'}
        </Button>
      </form>
    </section>
  )
}
