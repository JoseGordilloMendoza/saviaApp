import { useQuery } from '@tanstack/react-query'
import { api } from '@/api/cliente'
import { mensajeDe } from '@/componentes/errores'
import { ValorCalculado } from '@/componentes/ValorCalculado'
import { useConsulta } from './useConsulta'
import { Tarjeta } from './ui'
import type { ResumenConsulta } from './tipos'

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
    <section className="flex flex-col gap-4 p-6">
      <h2 className="text-xl font-semibold text-bosque">1.0 Resumen</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <Tarjeta titulo="Paciente">
          <p>
            {r.paciente.nombres} {r.paciente.apellidos}
          </p>
          <p className="text-sm text-secundario">
            Consulta {r.consulta.numero} de {r.numero_consultas}
          </p>
          <p className="mt-2 text-sm">
            Peso actual: <ValorCalculado dato={r.peso_actual} />
          </p>
          <p className="text-sm">Cumplimiento: {r.cumplimiento ?? '—'}</p>
        </Tarjeta>
        <Tarjeta titulo="Signos vitales">
          <p className="text-sm">
            Presión: {s.presion_sistolica ?? '—'}/{s.presion_diastolica ?? '—'} mmHg
          </p>
          <p className="text-sm">Glucosa capilar: {s.glucosa_capilar ?? '—'} mg/dL</p>
        </Tarjeta>
        <Tarjeta titulo="Diagnósticos">
          <p className="text-sm">{lista(r.diagnosticos.map((d) => d.condicion))}</p>
        </Tarjeta>
        <Tarjeta titulo="Medicamentos y suplementos">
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
      </div>
    </section>
  )
}
