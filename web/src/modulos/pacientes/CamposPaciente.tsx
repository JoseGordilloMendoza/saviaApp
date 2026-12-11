import type { FieldErrors, UseFormRegister } from 'react-hook-form'
import { Campo } from '@/componentes/Campo'
import { AreaTexto, Selector } from '@/componentes/CamposExtra'
import type { DatosPaciente } from './esquema'

interface Props {
  register: UseFormRegister<DatosPaciente>
  errors: FieldErrors<DatosPaciente>
  deshabilitado?: boolean
  femenino: boolean
}

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4 rounded-tarjeta border border-linea bg-white p-5">
      <legend className="px-1 text-base font-semibold text-bosque">{titulo}</legend>
      {children}
    </fieldset>
  )
}

/** Campos de datos del paciente, compartidos por el alta y el expediente. */
export function CamposPaciente({ register, errors, deshabilitado, femenino }: Props) {
  const bloqueo = { disabled: deshabilitado }
  return (
    <>
      <Seccion titulo="Datos personales">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo
            etiqueta="Nombres"
            autoComplete="off"
            error={errors.nombres?.message}
            {...bloqueo}
            {...register('nombres')}
          />
          <Campo
            etiqueta="Apellidos"
            autoComplete="off"
            error={errors.apellidos?.message}
            {...bloqueo}
            {...register('apellidos')}
          />
          <Campo
            etiqueta="Fecha de nacimiento"
            type="date"
            error={errors.fecha_nacimiento?.message}
            {...bloqueo}
            {...register('fecha_nacimiento')}
          />
          <Selector etiqueta="Sexo" error={errors.sexo?.message} {...bloqueo} {...register('sexo')}>
            <option value="">Elige una opción</option>
            <option value="femenino">Femenino</option>
            <option value="masculino">Masculino</option>
          </Selector>
          <Campo
            etiqueta="DNI"
            inputMode="numeric"
            maxLength={8}
            error={errors.dni?.message}
            {...bloqueo}
            {...register('dni')}
          />
        </div>
        {femenino && (
          <div className="flex flex-wrap gap-6 text-sm">
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" {...bloqueo} {...register('gestante')} /> Gestante
            </label>
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" {...bloqueo} {...register('lactancia')} /> En lactancia
            </label>
            {errors.gestante?.message && (
              <p role="alert" className="text-xs text-error">
                {errors.gestante.message}
              </p>
            )}
          </div>
        )}
      </Seccion>

      <Seccion titulo="Contacto">
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo
            etiqueta="Teléfono"
            type="tel"
            error={errors.telefono?.message}
            {...bloqueo}
            {...register('telefono')}
          />
          <Campo
            etiqueta="WhatsApp"
            type="tel"
            error={errors.whatsapp?.message}
            {...bloqueo}
            {...register('whatsapp')}
          />
          <Campo
            etiqueta="Correo"
            type="email"
            error={errors.correo?.message}
            {...bloqueo}
            {...register('correo')}
          />
        </div>
        <p className="-mt-2 text-xs text-secundario">Basta con uno de los tres.</p>
      </Seccion>

      <Seccion titulo="Ubicación">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Dirección" {...bloqueo} {...register('direccion')} />
          <Campo etiqueta="Distrito" {...bloqueo} {...register('distrito')} />
          <Campo etiqueta="Provincia" {...bloqueo} {...register('provincia')} />
          <Campo etiqueta="Región" {...bloqueo} {...register('region')} />
          <Campo etiqueta="País" {...bloqueo} {...register('pais')} />
        </div>
      </Seccion>

      <Seccion titulo="Motivo y anotaciones">
        <AreaTexto etiqueta="Motivo de consulta" {...bloqueo} {...register('motivo')} />
        <AreaTexto etiqueta="Anotaciones" {...bloqueo} {...register('anotaciones')} />
      </Seccion>
    </>
  )
}
