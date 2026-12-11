import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useSearchParams } from 'react-router'
import { api } from '@/api/cliente'
import { Button } from '@/components/ui/button'
import { Campo } from '@/componentes/Campo'
import { aplicarErrores } from '@/componentes/errores'
import { contrasenaNueva } from './esquemas'
import { MarcoAcceso, MensajeError } from './MarcoAcceso'

const esquema = z
  .object({ contrasena_nueva: contrasenaNueva, repetir: z.string() })
  .refine((d) => d.contrasena_nueva === d.repetir, {
    path: ['repetir'],
    message: 'Las contraseñas no coinciden.',
  })
type Datos = z.infer<typeof esquema>

export default function ConfirmarRecuperacion() {
  const [params] = useSearchParams()
  const uid = params.get('uid')
  const token = params.get('token')
  const [listo, setListo] = useState(false)
  const [general, setGeneral] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Datos>({ resolver: zodResolver(esquema) })

  if (!uid || !token) {
    return (
      <MarcoAcceso titulo="Enlace incompleto">
        <p className="text-sm text-tinta">El enlace no es válido. Pide uno nuevo.</p>
        <Link
          to="/recuperar"
          className="mt-5 inline-block text-sm text-verde underline-offset-4 hover:underline"
        >
          Pedir un enlace nuevo
        </Link>
      </MarcoAcceso>
    )
  }

  async function enviar(datos: Datos) {
    setGeneral(null)
    try {
      await api.post(
        'auth/recuperar/confirmar/',
        { uid, token, contrasena_nueva: datos.contrasena_nueva },
        { conSesion: false },
      )
      setListo(true)
    } catch (error) {
      setGeneral(aplicarErrores(error, setError, ['contrasena_nueva']))
    }
  }

  if (listo) {
    return (
      <MarcoAcceso titulo="Contraseña actualizada">
        <p className="text-sm text-tinta">Ya puedes ingresar con tu contraseña nueva.</p>
        <Link
          to="/ingreso"
          className="mt-5 inline-block text-sm text-verde underline-offset-4 hover:underline"
        >
          Ir al ingreso
        </Link>
      </MarcoAcceso>
    )
  }

  return (
    <MarcoAcceso titulo="Crea una contraseña nueva">
      <form onSubmit={handleSubmit(enviar)} noValidate className="flex flex-col gap-4">
        <Campo
          etiqueta="Contraseña nueva"
          type="password"
          autoComplete="new-password"
          error={errors.contrasena_nueva?.message}
          {...register('contrasena_nueva')}
        />
        <Campo
          etiqueta="Repite la contraseña"
          type="password"
          autoComplete="new-password"
          error={errors.repetir?.message}
          {...register('repetir')}
        />
        <MensajeError texto={general} />
        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting ? 'Guardando…' : 'Guardar contraseña'}
        </Button>
      </form>
    </MarcoAcceso>
  )
}
