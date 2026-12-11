import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Campo } from '@/componentes/Campo'
import { aplicarErrores } from '@/componentes/errores'
import { MarcoAcceso, MensajeError } from './MarcoAcceso'
import { useSesion } from './useSesion'

const esquema = z.object({
  correo: z.email('Escribe un correo válido.'),
  contrasena: z.string().min(1, 'Escribe tu contraseña.'),
})
type Datos = z.infer<typeof esquema>

export default function Ingreso() {
  const { estado, ingresar } = useSesion()
  const navegar = useNavigate()
  const ubicacion = useLocation()
  const [general, setGeneral] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Datos>({ resolver: zodResolver(esquema) })

  if (estado === 'autenticado') return <Navigate to="/" replace />

  const destino = (ubicacion.state as { desde?: string } | null)?.desde ?? '/'

  async function enviar(datos: Datos) {
    setGeneral(null)
    try {
      await ingresar(datos.correo.trim(), datos.contrasena)
      navegar(destino, { replace: true })
    } catch (error) {
      setGeneral(aplicarErrores(error, setError, ['correo', 'contrasena']))
    }
  }

  return (
    <MarcoAcceso
      titulo="Ingresa a tu espacio"
      descripcion="Usa el correo con el que te dieron de alta."
    >
      <form onSubmit={handleSubmit(enviar)} noValidate className="flex flex-col gap-4">
        <Campo
          etiqueta="Correo"
          type="email"
          autoComplete="username"
          error={errors.correo?.message}
          {...register('correo')}
        />
        <Campo
          etiqueta="Contraseña"
          type="password"
          autoComplete="current-password"
          error={errors.contrasena?.message}
          {...register('contrasena')}
        />
        <MensajeError texto={general} />
        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting ? 'Ingresando…' : 'Ingresar'}
        </Button>
        <Link
          to="/recuperar"
          className="text-center text-sm text-verde underline-offset-4 hover:underline"
        >
          Olvidé mi contraseña
        </Link>
      </form>
    </MarcoAcceso>
  )
}
