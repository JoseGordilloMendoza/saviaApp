import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { api } from '@/api/cliente'
import { Campo } from '@/componentes/Campo'
import { aplicarErrores, mensajeDe } from '@/componentes/errores'
import { Button } from '@/components/ui/button'
import { CamposPaciente } from './CamposPaciente'
import { esMenorDeEdad } from './edad'
import { aCuerpo, CAMPOS_PACIENTE, type DatosPaciente, esquemaPaciente, VACIO } from './esquema'
import { SelectorEtiquetas } from './SelectorEtiquetas'
import type { Consulta, Paciente } from './tipos'

type Salida = 'consulta' | 'cita' | 'guardar'

/** Alta de paciente: formulario centrado, sin panel lateral. */
export default function NuevoPaciente() {
  const navegar = useNavigate()
  const cliente = useQueryClient()
  const [general, setGeneral] = useState<string | null>(null)
  const [guardando, setGuardando] = useState<Salida | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm<DatosPaciente>({
    resolver: zodResolver(esquemaPaciente),
    defaultValues: VACIO,
  })

  const nacimiento = useWatch({ control, name: 'fecha_nacimiento' })
  const menor = esMenorDeEdad(nacimiento)
  const femenino = useWatch({ control, name: 'sexo' }) === 'femenino'

  async function guardar(datos: DatosPaciente, salida: Salida) {
    setGeneral(null)
    setGuardando(salida)
    if (menor) {
      const faltan = (
        [
          ['tutor_nombres', 'Escribe el nombre del tutor.'],
          ['tutor_dni', 'El DNI del tutor debe tener 8 dígitos.'],
          ['tutor_parentesco', 'Indica el parentesco.'],
        ] as const
      ).filter(([campo]) =>
        campo === 'tutor_dni' ? !/^\d{8}$/.test(datos.tutor_dni) : !datos[campo].trim(),
      )
      if (!datos.tutor_telefono && !datos.tutor_correo)
        setError('tutor_telefono', { message: 'Registra un teléfono o un correo del tutor.' })
      for (const [campo, mensaje] of faltan) setError(campo, { message: mensaje })
      if (faltan.length > 0 || (!datos.tutor_telefono && !datos.tutor_correo)) return
    }

    let creado: Paciente
    try {
      creado = await api.post<Paciente>('pacientes/', aCuerpo(datos, { alta: true, menor }))
    } catch (error) {
      // Los errores de campos que no están en el formulario (p. ej. «tutor») salen arriba
      setGeneral(aplicarErrores(error, setError, CAMPOS_PACIENTE))
      return
    }
    void cliente.invalidateQueries({ queryKey: ['pacientes'] })

    if (salida === 'cita') return navegar(`/agenda?paciente=${creado.id}`)
    if (salida === 'consulta') {
      try {
        const consulta = await api.post<Consulta>(`pacientes/${creado.id}/consultas/`, {})
        return navegar(`/consulta/${consulta.id}`)
      } catch (error) {
        return navegar(`/pacientes/${creado.id}`, {
          state: {
            aviso: `El paciente quedó registrado, pero no se pudo iniciar la consulta. ${mensajeDe(error)}`,
          },
        })
      }
    }
    navegar(`/pacientes/${creado.id}`)
  }

  return (
    <section className="mx-auto w-full max-w-3xl p-6">
      <nav aria-label="Ruta" className="mb-2 text-sm">
        <Link to="/pacientes" className="text-verde underline-offset-4 hover:underline">
          Pacientes
        </Link>
      </nav>
      <h1 className="text-2xl font-semibold text-bosque">Nuevo paciente</h1>

      <form
        onSubmit={handleSubmit((d) => guardar(d, 'guardar'))}
        noValidate
        className="mt-5 flex flex-col gap-5"
      >
        <CamposPaciente register={register} errors={errors} femenino={femenino} />

        <fieldset className="flex flex-col gap-4 rounded-tarjeta border border-linea bg-white p-5">
          <legend className="px-1 text-base font-semibold text-bosque">Etiquetas</legend>
          <Controller
            control={control}
            name="etiquetas"
            render={({ field }) => (
              <SelectorEtiquetas valor={field.value} onChange={field.onChange} />
            )}
          />
        </fieldset>

        {menor && (
          <fieldset
            aria-label="Datos del tutor"
            className="flex flex-col gap-4 rounded-tarjeta border border-aji/70 bg-crema p-5"
          >
            <legend className="px-1 text-base font-semibold text-bosque">Tutor</legend>
            <p className="text-sm text-secundario">
              El paciente es menor de 18 años: registra a su tutor, quien da el consentimiento y
              ingresa a la app.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo
                etiqueta="Nombres del tutor"
                error={errors.tutor_nombres?.message}
                {...register('tutor_nombres')}
              />
              <Campo
                etiqueta="DNI del tutor"
                inputMode="numeric"
                maxLength={8}
                error={errors.tutor_dni?.message}
                {...register('tutor_dni')}
              />
              <Campo
                etiqueta="Parentesco"
                placeholder="Madre, padre, abuela…"
                error={errors.tutor_parentesco?.message}
                {...register('tutor_parentesco')}
              />
              <Campo
                etiqueta="Teléfono del tutor"
                type="tel"
                error={errors.tutor_telefono?.message}
                {...register('tutor_telefono')}
              />
              <Campo
                etiqueta="Correo del tutor"
                type="email"
                error={errors.tutor_correo?.message}
                {...register('tutor_correo')}
              />
            </div>
          </fieldset>
        )}

        <div className="flex flex-col gap-1 rounded-tarjeta border border-linea bg-white p-5">
          <label className="inline-flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              className="mt-0.5"
              aria-invalid={errors.consentimiento ? true : undefined}
              {...register('consentimiento')}
            />
            <span>
              {menor
                ? 'Su tutor acepta el tratamiento de los datos personales y de salud del paciente.'
                : 'El paciente acepta el tratamiento de sus datos personales y de salud.'}
            </span>
          </label>
          {errors.consentimiento && (
            <p role="alert" className="text-xs text-error">
              {errors.consentimiento.message}
            </p>
          )}
        </div>

        {general && (
          <p role="alert" className="rounded-campo bg-error/10 px-3 py-2 text-sm text-error">
            {general}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            size="lg"
            disabled={isSubmitting}
            onClick={() => void handleSubmit((d) => guardar(d, 'guardar'))()}
          >
            Solo guardar
          </Button>
          <Button
            type="button"
            variant="outline"
            size="lg"
            disabled={isSubmitting}
            onClick={() => void handleSubmit((d) => guardar(d, 'cita'))()}
          >
            Agendar cita
          </Button>
          <Button
            type="button"
            size="lg"
            disabled={isSubmitting}
            onClick={() => void handleSubmit((d) => guardar(d, 'consulta'))()}
          >
            {isSubmitting && guardando === 'consulta' ? 'Guardando…' : 'Iniciar consulta ahora'}
          </Button>
        </div>
      </form>
    </section>
  )
}
