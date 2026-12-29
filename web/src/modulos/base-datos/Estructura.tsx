import { Navigate, NavLink, useParams } from 'react-router'
import { PantallaEnDesarrollo } from '@/modulos/consulta/PantallaEnDesarrollo'
import { cn } from '@/lib/utils'

export const BASE_ESTRUCTURAS = [
  { ruta: 'suplementos', nombre: 'Suplementos', campos: ['Tipo', 'Descripción', 'Cantidad', 'Frecuencia', 'Tiempo de uso'] },
  { ruta: 'medicamentos', nombre: 'Medicamentos', campos: ['Nombre genérico', 'Marca', 'Dosis', 'Frecuencia', 'Horario', 'Tiempo de uso'] },
  { ruta: 'ejercicios', nombre: 'Ejercicios físicos', campos: ['Campo 1', 'Campo 2', 'Campo 3'] },
]

const SECCIONES = {
  catalogos: [
    { ruta: 'regimenes', nombre: 'Regímenes semanales' },
    { ruta: 'dietas', nombre: 'Dietas diarias' },
    { ruta: 'tiempos', nombre: 'Tiempos de comida' },
    { ruta: 'cuestionarios', nombre: 'Cuestionarios' },
    { ruta: 'prescripciones', nombre: 'Prescripciones de actividad física' },
  ],
  complementos: [
    { ruta: 'dietas-automaticas', nombre: 'Dietas automáticas por gramaje y equivalentes' },
    { ruta: 'ia', nombre: 'Asesor IA' },
    { ruta: 'reportes', nombre: 'Reportes' },
    { ruta: 'pagos', nombre: 'Pagos' },
  ],
}

export function EstructuraBase({ ruta }: { ruta: string }) {
  const seccion = BASE_ESTRUCTURAS.find((s) => s.ruta === ruta)!
  return <PantallaEnDesarrollo submodulo={{ numero: 'Base de datos ·', nombre: seccion.nombre }} campos={seccion.campos} />
}

export function EstructuraSeccion({ tipo }: { tipo: keyof typeof SECCIONES }) {
  const { seccion } = useParams()
  const opciones = SECCIONES[tipo]
  const actual = opciones.find((s) => s.ruta === seccion)
  if (!actual) return <Navigate to={`/${tipo}/${opciones[0].ruta}`} replace />
  return (
    <div className="flex flex-1 flex-col">
      <nav aria-label={tipo === 'catalogos' ? 'Catálogos' : 'Complementos'} className="flex flex-wrap gap-1 border-b border-linea bg-white px-4 py-2">
        {opciones.map((s) => (
          <NavLink key={s.ruta} to={`/${tipo}/${s.ruta}`} className={({ isActive }) => cn(
            'flex h-9 items-center rounded-pildora px-3.5 text-sm',
            isActive ? 'bg-salvia font-semibold text-bosque' : 'text-secundario hover:bg-salvia/60',
          )}>{s.nombre}</NavLink>
        ))}
      </nav>
      <PantallaEnDesarrollo submodulo={{ numero: tipo === 'catalogos' ? 'Catálogos ·' : 'Complementos ·', nombre: actual.nombre }} />
    </div>
  )
}
