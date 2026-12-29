import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '@/api/cliente'
import { formatearFecha } from '@/componentes/formato'
import { useConsulta } from './useConsulta'
import { filas } from './ui'

interface Fila {
  id: string
  numero: number
  fecha: string
}

/** Selector de consultas anteriores del paciente (FR-006): permite revisar otra consulta. */
export function HistorialConsultas() {
  const { pacienteId } = useConsulta()
  const { consultaId, modulo, submodulo } = useParams()
  const ir = useNavigate()
  const q = useQuery({
    queryKey: ['consultas-paciente', pacienteId],
    enabled: !!pacienteId,
    queryFn: () =>
      api.get<Fila[] | { results: Fila[] }>(`pacientes/${pacienteId}/consultas/`, {
        consulta: { page_size: 100 },
      }),
  })
  const items = filas(q.data)
  if (items.length < 2) return null
  return (
    <label className="flex items-center gap-2 text-sm">
      Consulta
      <select
        className="h-8 rounded-campo border border-linea bg-white px-2"
        value={consultaId}
        onChange={(e) => {
          ir(`/consulta/${e.target.value}/${modulo}/${submodulo}`)
        }}
      >
        {items.map((c) => (
          <option key={c.id} value={c.id}>
            {c.numero} · {formatearFecha(c.fecha)}
          </option>
        ))}
      </select>
      <Link to={`/pacientes/${pacienteId}`} className="text-verde underline">
        Expediente
      </Link>
    </label>
  )
}
