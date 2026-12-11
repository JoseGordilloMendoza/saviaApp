/** Formas del módulo 4 Intervención (api.md, historia 5). */
import type { Versionado } from '../clinicos/tipos'

export interface BorradorPES {
  provisional: boolean
  pendiente: string
  disponible: boolean
  motivo?: 'solo_adultos' | 'faltan_datos' | 'sin_hallazgos'
  problema?: string
  etiologia?: string
  signos_sintomas?: string
}

export interface DiagnosticoPES extends Versionado {
  id: string
  problema: string
  etiologia: string
  signos_sintomas: string
  objetivo: string
  metas: string[]
  estado: 'borrador' | 'confirmado'
  borrador_automatico: BorradorPES
}

export type Cantidad = { valor: number; unidad: string } | { valor: null; motivo: string }

export interface Requerimiento extends Versionado {
  id: string
  energia_kcal: number | null
  proteinas_g: number | null
  carbohidratos_g: number | null
  grasas_g: number | null
  agua_ml: number | null
  origen: string
  por_kg: Record<'proteinas_g' | 'carbohidratos_g' | 'grasas_g', Cantidad>
}

export type ColorSemaforo = 'gris' | 'amarillo' | 'verde' | 'rojo_suave' | 'rojo_intenso'
export type Adecuacion =
  { valor: number; unidad: string; color: ColorSemaforo } | { valor: null; motivo: string }

export type Nutrientes = Record<string, number | null>

export interface ItemPlan extends Versionado {
  id: string
  tipo: 'alimento' | 'receta'
  nombre: string
  cantidad_g: number | null
  porciones: number | null
  nutrientes: Nutrientes
  pesos: {
    neto?: Cantidad
    crudo?: Cantidad
    cocido?: Cantidad
    medida_casera?: { medida: string; cantidad: number } | { valor: null; motivo: string }
  }
  ingredientes: { nombre: string; cantidad_g: number }[]
}

export interface ComidaPlan extends Versionado {
  id: string
  dia: number
  tiempo_comida: string
  orden: number
  items: ItemPlan[]
}

export interface Plan {
  id: string
  consulta: string
  numero_version: number
  estado: 'borrador' | 'publicado' | 'reemplazado'
  publicado_en: string | null
  version: number
  comidas: ComidaPlan[]
  requerimiento: Record<string, number | null> | null
  limites_semaforo: { inferior: number; superior: number }
  por_dia: { dia: number; total: Nutrientes; adecuacion: Record<string, Adecuacion> }[]
}

export interface PlanResumen {
  id: string
  numero_version: number
  estado: Plan['estado']
}

export interface ConfiguracionSemaforo extends Versionado {
  limite_inferior: number
  limite_superior: number
}
