import {
  Apple,
  Bike,
  Calculator,
  ChartPie,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Dumbbell,
  Eye,
  FileHeart,
  FlaskConical,
  Footprints,
  GraduationCap,
  HeartPulse,
  History,
  LineChart,
  PersonStanding,
  Pill,
  Repeat,
  Salad,
  Scale,
  Soup,
  Stethoscope,
  Target,
  TrendingUp,
  UtensilsCrossed,
  Zap,
  type LucideIcon,
} from 'lucide-react'

export type EstadoPantalla = 'funcional' | 'parcial' | 'estructura'

export interface Submodulo {
  /** Segmento de la ruta, por ejemplo `signos-vitales`. */
  ruta: string
  /** Numeración que ve la nutricionista, por ejemplo `1.1`. */
  numero: string
  nombre: string
  icono: LucideIcon
  /** Según contracts/pantallas.md. «estructura» = navegable, sin guardar. */
  estado: EstadoPantalla
}

export interface Modulo {
  ruta: string
  numero: number
  nombre: string
  icono: LucideIcon
  /** Color propio de la ficha de sus íconos; el ícono va en blanco encima. */
  color: string
  submodulos: Submodulo[]
}

/** Cinco módulos de la consulta (FR-011) y sus submódulos (contracts/pantallas.md). */
export const MODULOS: Modulo[] = [
  {
    ruta: 'evaluacion',
    numero: 1,
    nombre: 'Evaluación e historia clínica',
    icono: Stethoscope,
    color: '#c4543a',
    submodulos: [
      {
        ruta: 'resumen',
        numero: '1.0',
        nombre: 'Resumen',
        icono: ClipboardList,
        estado: 'funcional',
      },
      {
        ruta: 'signos-vitales',
        numero: '1.1',
        nombre: 'Signos vitales',
        icono: HeartPulse,
        estado: 'funcional',
      },
      {
        ruta: 'historia-clinica',
        numero: '1.2',
        nombre: 'Historia clínica',
        icono: FileHeart,
        estado: 'funcional',
      },
      {
        ruta: 'medicamentos',
        numero: '1.3',
        nombre: 'Medicamentos y suplementos',
        icono: Pill,
        estado: 'funcional',
      },
      {
        ruta: 'examenes',
        numero: '1.4',
        nombre: 'Exámenes clínicos',
        icono: FlaskConical,
        estado: 'funcional',
      },
      {
        ruta: 'estilo-de-vida',
        numero: '1.5',
        nombre: 'Estilo de vida',
        icono: Footprints,
        estado: 'parcial',
      },
    ],
  },
  {
    ruta: 'fisica',
    numero: 2,
    nombre: 'Física y antropométrica',
    icono: PersonStanding,
    color: '#2f6f9f',
    submodulos: [
      {
        ruta: 'mediciones',
        numero: '2.1',
        nombre: 'Mediciones básicas',
        icono: Scale,
        estado: 'parcial',
      },
      {
        ruta: 'composicion-corporal',
        numero: '2.2',
        nombre: 'Composición corporal',
        icono: ChartPie,
        estado: 'estructura',
      },
      {
        ruta: 'bioimpedancia',
        numero: '2.3',
        nombre: 'Bioimpedancia',
        icono: Zap,
        estado: 'estructura',
      },
      {
        ruta: 'signos-fisicos',
        numero: '2.4',
        nombre: 'Signos físicos',
        icono: Eye,
        estado: 'estructura',
      },
      {
        ruta: 'pruebas-fisicas',
        numero: '2.5',
        nombre: 'Pruebas físicas',
        icono: Dumbbell,
        estado: 'estructura',
      },
    ],
  },
  {
    ruta: 'dietetica',
    numero: 3,
    nombre: 'Dietética',
    icono: Apple,
    color: '#4f8a34',
    submodulos: [
      {
        ruta: 'antecedentes',
        numero: '3.1',
        nombre: 'Antecedentes dietéticos',
        icono: History,
        estado: 'funcional',
      },
      {
        ruta: 'recordatorio-24h',
        numero: '3.2',
        nombre: 'Recordatorio de 24 horas',
        icono: Clock,
        estado: 'funcional',
      },
      {
        ruta: 'frecuencia-consumo',
        numero: '3.3',
        nombre: 'Frecuencia de consumo e IAS',
        icono: UtensilsCrossed,
        estado: 'parcial',
      },
    ],
  },
  {
    ruta: 'intervencion',
    numero: 4,
    nombre: 'Intervención',
    icono: Target,
    color: '#b0701a',
    submodulos: [
      {
        ruta: 'diagnostico',
        numero: '4.1',
        nombre: 'Diagnóstico PES',
        icono: ClipboardCheck,
        estado: 'funcional',
      },
      {
        ruta: 'requerimientos',
        numero: '4.2',
        nombre: 'Requerimientos',
        icono: Calculator,
        estado: 'parcial',
      },
      {
        ruta: 'plan-alimentacion',
        numero: '4.3',
        nombre: 'Plan de alimentación',
        icono: Salad,
        estado: 'funcional',
      },
      {
        ruta: 'plan-rapido',
        numero: '4.4',
        nombre: 'Plan rápido',
        icono: Soup,
        estado: 'estructura',
      },
      {
        ruta: 'cambio-habitos',
        numero: '4.5',
        nombre: 'Cambio de hábitos',
        icono: Repeat,
        estado: 'estructura',
      },
      {
        ruta: 'educacion',
        numero: '4.6',
        nombre: 'Educación nutricional',
        icono: GraduationCap,
        estado: 'estructura',
      },
      {
        ruta: 'actividad-fisica',
        numero: '4.7',
        nombre: 'Actividad física',
        icono: Bike,
        estado: 'estructura',
      },
    ],
  },
  {
    ruta: 'monitoreo',
    numero: 5,
    nombre: 'Monitoreo',
    icono: LineChart,
    color: '#7a5aa6',
    submodulos: [
      {
        ruta: 'seguimiento',
        numero: '5.1',
        nombre: 'Seguimiento',
        icono: TrendingUp,
        estado: 'estructura',
      },
    ],
  },
]

export function buscarModulo(ruta: string | undefined) {
  return MODULOS.find((m) => m.ruta === ruta)
}

export function buscarSubmodulo(modulo: Modulo, ruta: string | undefined) {
  return modulo.submodulos.find((s) => s.ruta === ruta)
}

/** Primer submódulo de un módulo: a donde se llega al cambiar de módulo. */
export const primeraRuta = (modulo: Modulo) => `${modulo.ruta}/${modulo.submodulos[0].ruta}`
