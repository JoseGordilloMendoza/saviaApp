import {
  Activity,
  Apple,
  ClipboardList,
  Dumbbell,
  FlaskConical,
  HeartPulse,
  LineChart,
  NotebookPen,
  Pill,
  Ruler,
  Salad,
  Scale,
  Soup,
  Stethoscope,
  Target,
  Timer,
  UtensilsCrossed,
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
  submodulos: Submodulo[]
}

/** Cinco módulos de la consulta (FR-011) y sus submódulos (contracts/pantallas.md). */
export const MODULOS: Modulo[] = [
  {
    ruta: 'evaluacion',
    numero: 1,
    nombre: 'Evaluación e historia clínica',
    icono: Stethoscope,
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
        icono: NotebookPen,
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
        icono: Activity,
        estado: 'parcial',
      },
    ],
  },
  {
    ruta: 'fisica',
    numero: 2,
    nombre: 'Física y antropométrica',
    icono: Ruler,
    submodulos: [
      {
        ruta: 'mediciones',
        numero: '2.1',
        nombre: 'Mediciones básicas',
        icono: Ruler,
        estado: 'parcial',
      },
      {
        ruta: 'composicion-corporal',
        numero: '2.2',
        nombre: 'Composición corporal',
        icono: Scale,
        estado: 'estructura',
      },
      {
        ruta: 'bioimpedancia',
        numero: '2.3',
        nombre: 'Bioimpedancia',
        icono: Activity,
        estado: 'estructura',
      },
      {
        ruta: 'signos-fisicos',
        numero: '2.4',
        nombre: 'Signos físicos',
        icono: Stethoscope,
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
    submodulos: [
      {
        ruta: 'antecedentes',
        numero: '3.1',
        nombre: 'Antecedentes dietéticos',
        icono: NotebookPen,
        estado: 'funcional',
      },
      {
        ruta: 'recordatorio-24h',
        numero: '3.2',
        nombre: 'Recordatorio de 24 horas',
        icono: Timer,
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
    submodulos: [
      {
        ruta: 'diagnostico',
        numero: '4.1',
        nombre: 'Diagnóstico PES',
        icono: ClipboardList,
        estado: 'funcional',
      },
      {
        ruta: 'requerimientos',
        numero: '4.2',
        nombre: 'Requerimientos',
        icono: Scale,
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
        icono: Target,
        estado: 'estructura',
      },
      {
        ruta: 'educacion',
        numero: '4.6',
        nombre: 'Educación nutricional',
        icono: NotebookPen,
        estado: 'estructura',
      },
      {
        ruta: 'actividad-fisica',
        numero: '4.7',
        nombre: 'Actividad física',
        icono: Dumbbell,
        estado: 'estructura',
      },
    ],
  },
  {
    ruta: 'monitoreo',
    numero: 5,
    nombre: 'Monitoreo',
    icono: LineChart,
    submodulos: [
      {
        ruta: 'seguimiento',
        numero: '5.1',
        nombre: 'Seguimiento',
        icono: LineChart,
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
