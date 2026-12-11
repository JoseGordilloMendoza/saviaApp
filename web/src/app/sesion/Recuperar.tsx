import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link } from 'react-router'
import { api } from '@/api/cliente'
import { Button } from '@/components/ui/button'
import { Campo } from '@/componentes/Campo'
import { aplicarErrores } from '@/componentes/errores'
import { MarcoAcceso, MensajeError } from './MarcoAcceso'

const esquema = z.object({ correo: z.email('Escribe un correo válido.') })
type Datos = z.infer<typeof esquema>

export default function Recuperar() {
  const [enviado, setEnviado] = useState(false)
  const [general, setGeneral] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Datos>({ resolver: zodResolver(esquema) })

  async function enviar(datos: Datos) {
    setGeneral(null)
    try {
      await api.post('auth/recuperar/', { correo: datos.correo.trim() }, { conSesion: false })
      setEnviado(true)
    } catch (error) {
      setGeneral(aplicarErrores(error, setError, ['correo']))
    }
  }

  if (enviado) {
    return (
      <MarcoAcceso titulo="Revisa tu correo">
        <p className="text-sm text-tinta">
          Si el correo está registrado, te enviamos un enlace para crear una contraseña nueva. El
          enlace vale 1 hora.
        </p>
        <Link
          to="/ingreso"
          className="mt-5 inline-block text-sm text-verde underline-offset-4 hover:underline"
        >
          Volver al ingreso
        </Link>
      </MarcoAcceso>
    )
  }

  return (
    <MarcoAcceso
      titulo="Recupera tu contraseña"
      descripcion="Escribe tu correo y te enviaremos un enlace."
    >
      <form onSubmit={handleSubmit(enviar)} noValidate className="flex flex-col gap-4">
        <Campo
          etiqueta="Correo"
          type="email"
          autoComplete="username"
          error={errors.correo?.message}
          {...register('correo')}
        />
        <MensajeError texto={general} />
        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting ? 'Enviando…' : 'Enviar enlace'}
        </Button>
        <Link
          to="/ingreso"
          className="text-center text-sm text-verde underline-offset-4 hover:underline"
        >
          Volver al ingreso
        </Link>
      </form>
    </MarcoAcceso>
  )
}
