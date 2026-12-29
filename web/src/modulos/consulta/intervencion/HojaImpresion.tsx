import { createPortal } from 'react-dom'
import { formatearFecha, formatearNumero, formatearPorciones } from '@/componentes/formato'
import type { Cantidad, ItemPlan, Plan } from './tipos'

/** Respuesta de `GET planes/{id}/impresion/`. */
export interface DatosImpresion {
  paciente: string
  nutricionista: string
  especialidad?: string
  contacto?: string
  plan: Plan
}

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']

const gramos = (c: Cantidad | undefined) =>
  !c || c.valor === null ? '—' : `${formatearNumero(c.valor)} g`

const medidaCasera = (item: ItemPlan) => {
  const m = item.pesos.medida_casera
  return m && 'medida' in m ? `${formatearNumero(m.cantidad)} ${m.medida}` : '—'
}

const total = (valor: number | null | undefined, unidad: string) =>
  valor === null || valor === undefined
    ? 'no disponible'
    : `${formatearNumero(valor, unidad === 'kcal' ? 0 : 1)} ${unidad}`

/**
 * Hoja A4 que recibe el paciente (FR-039): toda la semana, sin notas, semáforo ni menús.
 * Se monta fuera de la aplicación y solo se ve al imprimir (ver `index.css`).
 */
export function HojaImpresion({ datos }: { datos: DatosImpresion }) {
  const { plan } = datos
  const dias = DIAS.map((nombre, i) => ({
    nombre,
    comidas: plan.comidas
      .filter((c) => c.dia === i + 1 && c.items.length > 0)
      .sort((a, b) => a.orden - b.orden),
    total: plan.por_dia.find((d) => d.dia === i + 1)?.total,
  })).filter((d) => d.comidas.length > 0)

  return createPortal(
    <article
      aria-label="Hoja para imprimir"
      className="hoja-impresion hidden text-xs text-tinta print:block"
    >
      <header className="mb-4 border-b-2 border-bosque pb-2">
        <h1 className="text-2xl font-semibold text-bosque">Plan de alimentación</h1>
        <p>Nutricionista: {datos.nutricionista}</p>
        {datos.especialidad && <p>Especialidad: {datos.especialidad}</p>}
        {datos.contacto && <p>Contacto: {datos.contacto}</p>}
        <p className="mt-2 text-sm">
          Paciente: <strong>{datos.paciente}</strong>
        </p>
        <p>
          Versión {plan.numero_version}
          {plan.publicado_en
            ? ` · publicado el ${formatearFecha(plan.publicado_en)}`
            : ' · borrador, aún sin publicar'}
        </p>
      </header>

      {dias.map((d) => (
        <section key={d.nombre} className="mb-4">
          <h2 className="border-b border-linea text-base font-semibold text-bosque">{d.nombre}</h2>
          {d.comidas.map((c) => (
            <table key={c.id} className="mt-2 w-full break-inside-avoid text-left">
              <caption className="text-left font-semibold">{c.tiempo_comida}</caption>
              <thead>
                <tr className="text-secundario">
                  <th scope="col" className="w-2/5 font-normal">
                    Alimento
                  </th>
                  <th scope="col" className="font-normal">
                    Medida casera
                  </th>
                  <th scope="col" className="text-right font-normal">
                    Neto
                  </th>
                  <th scope="col" className="text-right font-normal">
                    Crudo
                  </th>
                  <th scope="col" className="text-right font-normal">
                    Cocido
                  </th>
                </tr>
              </thead>
              <tbody>
                {c.items.map((it) => (
                  <tr key={it.id} className="border-t border-linea align-top">
                    <td className="py-0.5 pr-2">
                      {it.nombre}
                      {it.porciones ? ` (${formatearPorciones(it.porciones)})` : ''}
                    </td>
                    <td>{medidaCasera(it)}</td>
                    <td className="text-right">{gramos(it.pesos.neto)}</td>
                    <td className="text-right">{gramos(it.pesos.crudo)}</td>
                    <td className="text-right">{gramos(it.pesos.cocido)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
          {d.total && (
            <p className="mt-1 text-right font-medium">
              Total del día: {total(d.total.energia_kcal, 'kcal')} · Proteínas{' '}
              {total(d.total.proteinas_g, 'g')} · Carbohidratos{' '}
              {total(d.total.carbohidratos_g, 'g')} · Grasas {total(d.total.grasas_g, 'g')}
            </p>
          )}
        </section>
      ))}

      <footer className="border-t border-linea pt-2 text-secundario">
        Este plan fue elaborado por tu nutricionista para ti.
      </footer>
    </article>,
    document.body,
  )
}
