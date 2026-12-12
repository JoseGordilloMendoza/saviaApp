/** Formas de los módulos clínicos de la consulta (api.md, historia 2). */

export interface Versionado {
  version: number
}

export interface NotaConsulta extends Versionado {
  id: string
  contenido_html: string
}

export interface NotaPermanente extends Versionado {
  contenido_html: string
}

export interface NotaBuscada {
  id: string
  consulta: string
  numero: number
  fecha: string
  fragmento: string
}

export interface SignosVitales extends Versionado {
  id: string
  presion_sistolica: number | null
  presion_diastolica: number | null
  glucosa_capilar: number | null
  frecuencia_cardiaca: number | null
  otros: Record<string, string>
}

export interface Cirugia {
  nombre: string
  anio: number | null
}
export interface AntecedenteFamiliar {
  condicion: string
  parentesco: string
}
export interface CondicionSalud {
  condicion: string
  anio_diagnostico: number | null
}

export interface HistoriaClinica extends Versionado {
  id: string
  motivo: string
  antecedentes_personales: string
  cirugias: Cirugia[]
  antecedentes_familiares: AntecedenteFamiliar[]
  condiciones: CondicionSalud[]
}

export interface CondicionCatalogo {
  id: string
  nombre: string
  tipo: 'enfermedad' | 'cirugía'
  propia: boolean
}

export interface Medicamento extends Versionado {
  id: string
  nombre_generico: string
  marca: string
  dosis: string
  frecuencia: string
  horario: string
  tiempo_uso: string
}

export interface Suplemento extends Versionado {
  id: string
  tipo: string
  descripcion: string
  cantidad: string
  frecuencia: string
  tiempo_uso: string
}

export interface Escala {
  valor?: number | null
  comentario?: string
}
export interface Sustancia {
  tipo?: string
  cantidad?: string
  frecuencia?: string
}
export interface RespuestasEstiloVida {
  nivel_educativo?: string | null
  ocupacion?: string
  hobbies?: string
  estres?: Escala
  sueno?: { horas?: number | null; comentario?: string }
  motivacion?: Escala
  alcohol?: Sustancia
  tabaco?: Sustancia
  drogas?: Sustancia
}

export interface Actividad {
  tipo: string
  horas: number
}

export interface NivelActividad {
  nivel: string
  nombre: string
  descripcion: string
  factor: number | null
}

export interface EstiloVida extends Versionado {
  id: string
  respuestas: RespuestasEstiloVida
  modo: 'estandar' | 'especifico'
  nivel: string
  actividades: Actividad[]
  calculo: {
    suma_horas: number
    faltan_horas: number
    sobran_horas: number
    factor: { valor: number | null; motivo?: string; provisional?: boolean } | null
    niveles: NivelActividad[]
    mets: { actividad: string; met: number }[]
    provisional: boolean
    pendiente: string
  }
}

export type EstadoExamen = 'bajo' | 'normal' | 'alto' | null

export interface ExamenCatalogo extends Versionado {
  id: string
  clave: string
  nombre: string
  unidad: string
  referencia_min: number | null
  referencia_max: number | null
  categoria: 'bioquimico' | 'imagen' | 'otro'
  tipo_resultado: 'numerico' | 'curva' | 'cualitativo'
  visible: boolean
  referencia_provisional: boolean
}

export interface ExamenDelPaciente extends ExamenCatalogo {
  referencia_efectiva: {
    referencia_min: number | null
    referencia_max: number | null
    propia: boolean
  }
}

export interface ResultadoExamen {
  id: string
  examen: string
  consulta: string | null
  fecha: string
  valor: number | null
  valores_curva: Record<string, number> | null
  valor_texto: string
  referencia_min_usada: number | null
  referencia_max_usada: number | null
  estado: EstadoExamen
  estados_curva: Record<string, EstadoExamen> | null
  archivo_url: string | null
}

export interface ResumenConsulta {
  consulta: { id: string; numero: number; fecha: string; estado: string }
  paciente: { id: string; nombres: string; apellidos: string }
  numero_consultas: number
  peso_actual: { valor: number | null; unidad?: string; motivo?: string }
  cumplimiento: number | null
  signos_vitales: {
    presion_sistolica: number | null
    presion_diastolica: number | null
    glucosa_capilar: number | null
  }
  diagnosticos: { condicion: string; anio_diagnostico: number | null }[]
  medicamentos: string[]
  suplementos: string[]
  actividad_fisica: {
    modo: string | null
    nivel: string | null
    factor: { valor: number | null; provisional?: boolean } | null
    horas: number | null
  }
  antropometria: {
    talla: Dato
    cintura_medida: Dato
    imc: Dato & { clasificacion?: string }
    cintura: Dato & { riesgo?: string }
    porcentaje_grasa: Dato & { clasificacion?: string | null; provisional?: boolean }
  } | null
  /** La dieta vigente, como promedio diario del plan publicado. */
  intervencion: {
    publicado_en: string
    dias: number
    promedio_diario: Record<'energia_kcal' | Macronutriente, Dato>
    porcentajes: Record<Macronutriente, Dato>
  } | null
  actividad_reciente: unknown
}

type Dato = { valor: number | null; unidad?: string; motivo?: string }
type Macronutriente = 'proteinas_g' | 'carbohidratos_g' | 'grasas_g'

/** Los minutos de las curvas (FR-055); falta confirmar si el último es 180 (P-07). */
export const MINUTOS_CURVA = ['0', '30', '60', '120', '190'] as const
