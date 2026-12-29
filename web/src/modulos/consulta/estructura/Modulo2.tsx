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
    <section aria-labelledby="titulo-composicion" className="p-6">
      <h2 id="titulo-composicion" className="text-xl font-semibold text-bosque">2.2 Composición corporal</h2>
      <p className="mt-1 text-sm text-secundario">Esta pantalla está en desarrollo y todavía no guarda datos.</p>
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {[
          { titulo: 'Perímetros', campos: PERIMETROS },
          { titulo: 'Pliegues', campos: PLIEGUES },
          { titulo: 'Diámetros', campos: DIAMETROS },
        ].map(({ titulo, campos }) => (
          <fieldset key={titulo} disabled className="rounded-tarjeta border border-linea bg-white p-4">
            <legend className="px-1 font-semibold text-bosque">{titulo}</legend>
            <div className="grid gap-3">
              {campos.map((campo) => (
                <label key={campo} className="flex flex-col gap-1 text-sm text-tinta">
                  {campo}
                  <input type="text" className="h-10 rounded-campo border border-linea bg-salvia/50 px-3" />
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
    </section>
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
