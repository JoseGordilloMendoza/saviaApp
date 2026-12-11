import type { components } from '@/api/tipos'

export type Paciente = components['schemas']['Paciente']
export type PacienteLista = components['schemas']['PacienteLista']
export type Etiqueta = components['schemas']['Etiqueta']
export type Pagina<T> = {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}
export type CuentaApp = components['schemas']['CuentaAppSalida']
export type Consulta = components['schemas']['Consulta']
