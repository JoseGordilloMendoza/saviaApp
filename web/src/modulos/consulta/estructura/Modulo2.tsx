import { PantallaEnDesarrollo } from '../PantallaEnDesarrollo'

const PERIMETROS = [
  'Cabeza',
  'Cuello',
  'Brazo relajado',
  'Brazo contraído',
  'Antebrazo',
  'Muñeca',
  'Tórax mesoesternal',
  'Cintura',
  'Umbilical',
  'Caderas',
  'Muslo',
  'Muslo medial',
  'Pantorrilla',
  'Tobillo',
]
const PLIEGUES = [
  'Bicipital',
  'Tricipital',
  'Subescapular',
  'Suprailíaco',
  'Abdominal',
  'Axilar',
  'Muslo frontal',
  'Pectoral',
  'Supraespinal',
  'Pantorrilla medial',
]
const DIAMETROS = [
  'Biestiloideo',
  'Femoral',
  'Humeral',
  'Bimaleolar',
  'Biacromial',
  'Tórax transverso',
  'Tórax anteroposterior',
  'Bicrestíleo',
  'Bitrocantérico',
]

/** 2.2 Composición corporal: estructura con las tres familias de medidas de FR-025 (P-03). */
export function ComposicionCorporal() {
  return (
    <PantallaEnDesarrollo
      submodulo={{ numero: '2.2', nombre: 'Composición corporal' }}
      campos={[
        ...PERIMETROS.map((n) => `Perímetro: ${n}`),
        ...PLIEGUES.map((n) => `Pliegue: ${n}`),
        ...DIAMETROS.map((n) => `Diámetro: ${n}`),
      ]}
    />
  )
}
export const Bioimpedancia = () => (
  <PantallaEnDesarrollo submodulo={{ numero: '2.3', nombre: 'Bioimpedancia' }} />
)
export const SignosFisicos = () => (
  <PantallaEnDesarrollo submodulo={{ numero: '2.4', nombre: 'Signos físicos' }} />
)
export const PruebasFisicas = () => (
  <PantallaEnDesarrollo submodulo={{ numero: '2.5', nombre: 'Pruebas físicas' }} />
)
