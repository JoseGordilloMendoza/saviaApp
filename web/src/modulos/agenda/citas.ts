/** Una cita de la agenda, como la entrega `GET citas/`. */
export interface Cita {
  id: string
  paciente: string
  paciente_nombre: string
  paciente_edad: { anios: number; meses: number }
  inicio: string
  fin: string
  nota: string
  version: number
  cruces?: Cita[]
}
