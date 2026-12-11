import type { ComponentType } from 'react'
import { Navigate, useParams } from 'react-router'
import { buscarModulo, buscarSubmodulo, primeraRuta } from './modulos'
import { EstiloVidaPantalla } from './clinicos/EstiloVida'
import { ExamenesPantalla } from './clinicos/Examenes'
import { HistoriaClinicaPantalla } from './clinicos/HistoriaClinica'
import { MedicionesPantalla } from './clinicos/Mediciones'
import {
  Bioimpedancia,
  ComposicionCorporal,
  PruebasFisicas,
  SignosFisicos,
} from './estructura/Modulo2'
import { MedicamentosPantalla } from './clinicos/Medicamentos'
import { ResumenPantalla } from './clinicos/Resumen'
import { SignosVitalesPantalla } from './clinicos/SignosVitales'
import { AntecedentesDieteticosPantalla } from './dietetica/AntecedentesDieteticos'
import { FrecuenciaConsumoPantalla } from './dietetica/FrecuenciaConsumo'
import { RecordatorioPantalla } from './dietetica/Recordatorio'
import { DiagnosticoPantalla } from './intervencion/Diagnostico'
import { PlanAlimentacionPantalla } from './intervencion/PlanAlimentacion'
import { RequerimientosPantalla } from './intervencion/Requerimientos'
import {
  ActividadFisicaIntervencion,
  CambioHabitos,
  EducacionNutricional,
  PlanRapido,
} from './estructura/Modulo4'
import { PantallaEnDesarrollo } from './PantallaEnDesarrollo'

/**
 * Pantallas ya construidas, por `modulo/submodulo`. Cada historia agrega las suyas aquí;
 * lo que no esté registrado se muestra como «En desarrollo».
 */
export const PANTALLAS: Record<string, ComponentType> = {
  'evaluacion/resumen': ResumenPantalla,
  'evaluacion/signos-vitales': SignosVitalesPantalla,
  'evaluacion/historia-clinica': HistoriaClinicaPantalla,
  'evaluacion/medicamentos': MedicamentosPantalla,
  'evaluacion/examenes': ExamenesPantalla,
  'evaluacion/estilo-de-vida': EstiloVidaPantalla,
  'fisica/mediciones': MedicionesPantalla,
  'fisica/composicion-corporal': ComposicionCorporal,
  'fisica/bioimpedancia': Bioimpedancia,
  'fisica/signos-fisicos': SignosFisicos,
  'fisica/pruebas-fisicas': PruebasFisicas,
  'dietetica/antecedentes': AntecedentesDieteticosPantalla,
  'dietetica/recordatorio-24h': RecordatorioPantalla,
  'dietetica/frecuencia-consumo': FrecuenciaConsumoPantalla,
  'intervencion/diagnostico': DiagnosticoPantalla,
  'intervencion/requerimientos': RequerimientosPantalla,
  'intervencion/plan-alimentacion': PlanAlimentacionPantalla,
  'intervencion/plan-rapido': PlanRapido,
  'intervencion/cambio-habitos': CambioHabitos,
  'intervencion/educacion': EducacionNutricional,
  'intervencion/actividad-fisica': ActividadFisicaIntervencion,
}

export function PantallaSubmodulo() {
  const { consultaId, modulo: rutaModulo, submodulo: rutaSubmodulo } = useParams()
  // Rutas absolutas: una relativa se sumaría a la dirección equivocada que se está corrigiendo.
  const base = `/consulta/${consultaId}`
  const modulo = buscarModulo(rutaModulo)
  if (!modulo)
    return <Navigate to={`${base}/${primeraRuta(buscarModulo('evaluacion')!)}`} replace />
  const submodulo = buscarSubmodulo(modulo, rutaSubmodulo)
  if (!submodulo) return <Navigate to={`${base}/${primeraRuta(modulo)}`} replace />

  const Pantalla = PANTALLAS[`${modulo.ruta}/${submodulo.ruta}`]
  return Pantalla ? <Pantalla /> : <PantallaEnDesarrollo submodulo={submodulo} />
}
