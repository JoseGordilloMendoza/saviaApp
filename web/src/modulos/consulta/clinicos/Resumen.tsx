import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Activity, ClipboardList, HeartPulse, Pill, Ruler, Scale, Utensils } from 'lucide-react'
import { api } from '@/api/cliente'
import { mensajeDe } from '@/componentes/errores'
import { formatearFecha } from '@/componentes/formato'
import { ValorCalculado } from '@/componentes/ValorCalculado'
import { Provisional } from './ModuloAutoguardado'
import { useConsulta } from './useConsulta'
import { Tarjeta } from './ui'
import type { ResumenConsulta } from './tipos'

const MACRONUTRIENTES = [
  ['proteinas_g', 'Proteínas'],
  ['carbohidratos_g', 'Carbohidratos'],
  ['grasas_g', 'Grasas'],
] as const

export function ResumenPantalla() {
  const { consultaId } = useConsulta()
  const q = useQuery({
    queryKey: ['resumen', consultaId],
    queryFn: () => api.get<ResumenConsulta>(`consultas/${consultaId}/resumen/`),
  })
  if (q.isPending)
    return (
      <p role="status" className="p-6 text-secundario">
        Cargando…
      </p>
    )
  if (q.error)
    return (
      <p role="alert" className="p-6 text-error">
        {mensajeDe(q.error)}
      </p>
    )
  const r = q.data
  const s = r.signos_vitales
  const lista = (v: string[]) => (v.length ? v.join(', ') : 'Sin registros')
  return (
    <section className="flex flex-col gap-5 p-6">
      <header>
        <h2 className="text-xl font-semibold text-bosque">1.0 Resumen</h2>
        <p className="text-sm text-secundario">
          {r.paciente.nombres} {r.paciente.apellidos} · consulta {r.consulta.numero}
        </p>
      </header>

      <dl className="grid gap-4 sm:grid-cols-3">
        <Indicador etiqueta="Peso actual" icono={<Scale />}>
          <ValorCalculado dato={r.peso_actual} className="text-2xl" />
        </Indicador>
        <Indicador etiqueta="Cumplimiento" icono={<Activity />}>
          <span className="text-2xl">{r.cumplimiento ?? 'Sin datos'}</span>
        </Indicador>
        <Indicador etiqueta="Consultas" icono={<ClipboardList />}>
          <span className="text-2xl">{r.numero_consultas}</span>
        </Indicador>
      </dl>

      <div className="grid gap-4 md:grid-cols-2">
        <Tarjeta titulo="Medidas" icono={<Ruler className="size-5" />}>
          <Medidas medidas={r.antropometria} />
        </Tarjeta>
        <Tarjeta titulo="Dieta vigente" icono={<Utensils className="size-5" />}>
          <Dieta dieta={r.intervencion} />
        </Tarjeta>
        <Tarjeta titulo="Signos vitales" icono={<HeartPulse className="size-5" />}>
          <p className="text-sm">
            Presión: {s.presion_sistolica ?? '—'}/{s.presion_diastolica ?? '—'} mmHg
          </p>
          <p className="text-sm">Glucosa capilar: {s.glucosa_capilar ?? '—'} mg/dL</p>
        </Tarjeta>
        <Tarjeta titulo="Diagnósticos">
          <p className="text-sm">{lista(r.diagnosticos.map((d) => d.condicion))}</p>
        </Tarjeta>
        <Tarjeta titulo="Medicamentos y suplementos" icono={<Pill className="size-5" />}>
          <p className="text-sm">Medicamentos: {lista(r.medicamentos)}</p>
          <p className="text-sm">Suplementos: {lista(r.suplementos)}</p>
        </Tarjeta>
        <Tarjeta titulo="Actividad física">
          <p className="text-sm">
            {r.actividad_fisica.nivel ??
              (r.actividad_fisica.horas
                ? `${r.actividad_fisica.horas} h registradas`
                : 'Sin registro')}
            {r.actividad_fisica.factor?.provisional && ' (factor provisional)'}
          </p>
        </Tarjeta>
        {r.actividad_reciente == null && (
          <Tarjeta titulo="Actividad reciente">
            <p className="text-sm text-secundario">Sin datos</p>
          </Tarjeta>
        )}
      </div>
    </section>
  )
}

function Indicador({ etiqueta, icono, children }: { etiqueta: string; icono: ReactNode; children: ReactNode }) {
  return (
    <div className="rounded-tarjeta border border-linea bg-white p-4">
      <dt className="mb-2 flex items-center gap-2 text-sm text-secundario">
        <span aria-hidden className="rounded-lg bg-salvia p-2 text-verde [&_svg]:size-5">{icono}</span>
        {etiqueta}
      </dt>
      <dd className="font-semibold text-bosque">{children}</dd>
    </div>
  )
}

function Medidas({ medidas }: { medidas: ResumenConsulta['antropometria'] }) {
  if (!medidas) return <p className="text-sm text-secundario">Sin medidas en esta consulta.</p>
  const { talla, imc, cintura, cintura_medida, porcentaje_grasa: grasa } = medidas
  const filas: [string, ReactNode][] = [
    ['Talla', <ValorCalculado dato={talla} />],
    [
      'IMC',
      <>
        <ValorCalculado dato={imc} />
        {imc.clasificacion && <span> · {imc.clasificacion}</span>}
      </>,
    ],
    [
      'Cintura',
      <>
        <ValorCalculado dato={cintura_medida} />
        {cintura.riesgo && <span> · riesgo {cintura.riesgo}</span>}
      </>,
    ],
    [
      'Grasa corporal',
      <>
        <ValorCalculado dato={grasa} />
        {grasa.clasificacion && <span> · {grasa.clasificacion}</span>}{' '}
        {grasa.provisional && <Provisional duda="P-17" />}
      </>,
    ],
  ]
  return (
    <dl className="flex flex-col gap-1.5 text-sm">
      {filas.map(([nombre, valor]) => (
        <div key={nombre} className="flex justify-between gap-3">
          <dt className="text-secundario">{nombre}</dt>
          <dd className="text-right text-tinta">{valor}</dd>
        </div>
      ))}
    </dl>
  )
}

/** La energía se muestra una sola vez y, debajo, los macronutrientes en gramos y porcentaje. */
function Dieta({ dieta }: { dieta: ResumenConsulta['intervencion'] }) {
  if (!dieta)
    return (
      <p className="text-sm text-secundario">Todavía no hay un plan de alimentación publicado.</p>
    )
  return (
    <div className="flex flex-col gap-2 text-sm">
      <p>
        <ValorCalculado
          dato={dieta.promedio_diario.energia_kcal}
          decimales={0}
          className="text-2xl font-semibold text-bosque"
        />{' '}
        <span className="text-secundario">
          al día{dieta.dias > 1 && ` (promedio de ${dieta.dias} días)`}
        </span>
      </p>
      <div role="img" aria-label="Distribución de energía por macronutriente" className="flex h-3 overflow-hidden rounded-full bg-salvia">
        {MACRONUTRIENTES.map(([clave, nombre], i) => {
          const porcentaje = dieta.porcentajes[clave]?.valor
          if (porcentaje == null || porcentaje <= 0 || porcentaje > 100) return null
          return <span key={clave} title={nombre} className={['bg-verde', 'bg-aji', 'bg-bosque'][i]}
            style={{ width: `${porcentaje}%` }} />
        })}
      </div>
      <table className="w-full">
        <thead className="text-left text-secundario">
          <tr>
            <th scope="col" className="font-medium">
              Macronutriente
            </th>
            <th scope="col" className="text-right font-medium">
              Cantidad
            </th>
            <th scope="col" className="text-right font-medium">
              De la energía
            </th>
          </tr>
        </thead>
        <tbody>
          {MACRONUTRIENTES.map(([clave, nombre]) => (
            <tr key={clave}>
              <th scope="row" className="text-left font-normal">
                {nombre}
              </th>
              <td className="text-right">
                <ValorCalculado dato={dieta.promedio_diario[clave]} />
              </td>
              <td className="text-right">
                <ValorCalculado dato={dieta.porcentajes[clave]} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-secundario">Publicada el {formatearFecha(dieta.publicado_en)}.</p>
    </div>
  )
}
