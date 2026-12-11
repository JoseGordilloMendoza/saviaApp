import type { Versionado } from '@/guardado/useGuardadoAutomatico'

export interface Pregunta {
  si_no?: boolean | null
  comentario?: string
}

export interface PatronComida {
  tiempo_comida?: string
  donde_come?: string
  quien_prepara?: string
}

export interface RespuestasAntecedentes {
  dietas_previas?: Pregunta
  abandono_dieta?: Pregunta
  facilidad_peso?: Pregunta
  alergias?: Pregunta
  intolerancias?: Pregunta
  preferencias?: string
  patron?: PatronComida[]
}

export interface Antecedentes extends Versionado {
  id: string
  respuestas: RespuestasAntecedentes
}

export type Cantidad = { valor: number; unidad: string } | { valor: null; motivo: string }

export interface ItemRecordatorio extends Versionado {
  id: string
  tiempo_comida: string
  tipo: 'alimento' | 'receta'
  nombre: string
  cantidad_g: number | null
  porciones: number | null
  nutrientes: Record<string, number | null>
}

export interface Recordatorio extends Versionado {
  id: string
  comentario: string
  items: ItemRecordatorio[]
  totales: Record<string, Cantidad>
  porcentajes: Record<string, Cantidad>
}

export type Frecuencia = 'diario' | 'casi_diario' | 'semanal' | 'mensual' | 'nunca'

export type ResultadoIas =
  | { valor: number; unidad: string; categoria: string | null }
  | { valor: null; motivo: string; pendiente?: string; filas?: string[] }

export interface FrecuenciaConsumo extends Versionado {
  id: string
  respuestas: Record<string, Frecuencia | null>
  version_estructura: string
  ias: ResultadoIas
}
