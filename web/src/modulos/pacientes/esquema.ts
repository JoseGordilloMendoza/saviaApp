import { z } from 'zod'
import { hoyISO } from './edad'
import type { Paciente } from './tipos'

const texto = z.string().trim()

/** Datos del formulario de paciente: los mismos del alta y del expediente. */
export const esquemaPaciente = z
  .object({
    nombres: texto.min(1, 'Escribe los nombres.'),
    apellidos: texto.min(1, 'Escribe los apellidos.'),
    fecha_nacimiento: z
      .string()
      .min(1, 'Indica la fecha de nacimiento.')
      .refine((v) => v <= hoyISO(), 'La fecha de nacimiento no puede ser futura.'),
    sexo: z.enum(['masculino', 'femenino'], { error: 'Indica el sexo.' }),
    dni: z.string().regex(/^\d{8}$/, 'El DNI debe tener 8 dígitos.'),
    telefono: texto,
    whatsapp: texto,
    correo: texto.refine((v) => v === '' || z.email().safeParse(v).success, 'Correo no válido.'),
    direccion: texto,
    distrito: texto,
    provincia: texto,
    region: texto,
    pais: texto,
    motivo: texto,
    anotaciones: texto,
    gestante: z.boolean(),
    lactancia: z.boolean(),
    etiquetas: z.array(z.string()),
    // Solo se usan en el alta de un menor de edad
    tutor_nombres: texto,
    tutor_dni: texto,
    tutor_parentesco: texto,
    tutor_telefono: texto,
    tutor_correo: texto,
    consentimiento: z.boolean().refine((v) => v, 'Confirma el consentimiento antes de guardar.'),
  })
  .superRefine((d, ctx) => {
    if (!d.telefono && !d.whatsapp && !d.correo)
      ctx.addIssue({
        code: 'custom',
        path: ['telefono'],
        message: 'Registra al menos un teléfono, WhatsApp o correo.',
      })
    if (d.sexo !== 'femenino' && (d.gestante || d.lactancia))
      ctx.addIssue({
        code: 'custom',
        path: ['gestante'],
        message: 'Gestación y lactancia solo aplican si el sexo es femenino.',
      })
  })

export type DatosPaciente = z.infer<typeof esquemaPaciente>

export const CAMPOS_PACIENTE = Object.keys(esquemaPaciente.shape)

export const VACIO: DatosPaciente = {
  nombres: '',
  apellidos: '',
  fecha_nacimiento: '',
  sexo: undefined as unknown as DatosPaciente['sexo'],
  dni: '',
  telefono: '',
  whatsapp: '',
  correo: '',
  direccion: '',
  distrito: '',
  provincia: '',
  region: '',
  pais: '',
  motivo: '',
  anotaciones: '',
  gestante: false,
  lactancia: false,
  etiquetas: [],
  tutor_nombres: '',
  tutor_dni: '',
  tutor_parentesco: '',
  tutor_telefono: '',
  tutor_correo: '',
  consentimiento: false,
}

export function deshacerPaciente(p: Paciente): DatosPaciente {
  return {
    ...VACIO,
    nombres: p.nombres,
    apellidos: p.apellidos,
    fecha_nacimiento: p.fecha_nacimiento,
    sexo: p.sexo,
    dni: p.dni,
    telefono: p.telefono ?? '',
    whatsapp: p.whatsapp ?? '',
    correo: p.correo ?? '',
    direccion: p.direccion ?? '',
    distrito: p.distrito ?? '',
    provincia: p.provincia ?? '',
    region: p.region ?? '',
    pais: p.pais ?? '',
    motivo: p.motivo ?? '',
    anotaciones: p.anotaciones ?? '',
    gestante: p.gestante ?? false,
    lactancia: p.lactancia ?? false,
    etiquetas: p.etiquetas ?? [],
    consentimiento: true,
  }
}

/** Cuerpo para la API a partir del formulario. */
export function aCuerpo(d: DatosPaciente, opciones: { alta: boolean; menor: boolean }) {
  const { tutor_nombres, tutor_dni, tutor_parentesco, tutor_telefono, tutor_correo, ...resto } = d
  const cuerpo: Record<string, unknown> = { ...resto }
  delete cuerpo.consentimiento
  if (opciones.alta) {
    cuerpo.consentimiento = { otorgado_por: opciones.menor ? 'tutor' : 'paciente' }
    if (opciones.menor)
      cuerpo.tutor = {
        nombres: tutor_nombres,
        dni: tutor_dni,
        parentesco: tutor_parentesco,
        telefono: tutor_telefono,
        correo: tutor_correo,
      }
  }
  return cuerpo
}
