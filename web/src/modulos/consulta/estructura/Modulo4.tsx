import { PantallaEnDesarrollo } from '../PantallaEnDesarrollo'

export const PlanRapido = () => (
  <PantallaEnDesarrollo
    submodulo={{ numero: '4.4', nombre: 'Plan rápido' }}
    campos={['Lista de intercambios', 'Porciones por grupo', 'Observaciones']}
  />
)
export const CambioHabitos = () => (
  <PantallaEnDesarrollo
    submodulo={{ numero: '4.5', nombre: 'Cambio de hábitos' }}
    campos={['Hábito actual', 'Hábito objetivo', 'Estrategia']}
  />
)
export const EducacionNutricional = () => (
  <PantallaEnDesarrollo
    submodulo={{ numero: '4.6', nombre: 'Educación nutricional' }}
    campos={['Tema', 'Material entregado', 'Observaciones']}
  />
)
export const ActividadFisicaIntervencion = () => (
  <PantallaEnDesarrollo
    submodulo={{ numero: '4.7', nombre: 'Actividad física' }}
    campos={['Tipo de actividad', 'Frecuencia', 'Duración']}
  />
)
