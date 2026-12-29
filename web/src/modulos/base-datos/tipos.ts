export interface Nutriente {
  valor: number | null
  unidad?: string
  motivo?: string
}

export interface Alimento {
  id: string
  codigo_fuente: string
  nombre: string
  estado: 'crudo' | 'cocido'
  grupo: string
  energia_kcal: number | null
  proteinas_g: number | null
  carbohidratos_g: number | null
  carbohidratos_aproximados: boolean
  grasas_g: number | null
  fibra_g: number | null
  otros_nutrientes: Record<string, Nutriente>
  medidas: { medida: string; gramos: number }[]
  porcentaje_rendimiento: number | null
  porcentaje_rendimiento_propio?: number | null
  factor_correccion: number | null
  factor_correccion_propio: number | null
  fuente: string
  origen: 'comun' | 'propio'
  version: number
}

export interface GrupoAlimento {
  grupo: string
  total: number
}

export interface Pagina<T> {
  count: number
  results: T[]
}

export interface Receta {
  id: string
  nombre: string
  preparacion: string
  porciones: number
  ingredientes: { alimento: string; nombre: string; estado: string; cantidad_g: number }[]
  nutrientes: {
    total: Record<string, Nutriente>
    por_porcion: Record<string, Nutriente>
    porcentaje_energia: Record<string, Nutriente>
  }
  version: number
}

export interface MedidaCasera {
  id: string
  nombre: string
  origen: 'comun' | 'propia'
  equivalencias: {
    alimento: string
    alimento_nombre?: string
    alimento_estado?: 'crudo' | 'cocido'
    gramos: number
  }[]
  version: number
}
