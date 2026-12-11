import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router'
import { api } from '@/api/cliente'
import type { Consulta } from '../tipos'

/** La consulta abierta; comparte la caché con el marco, así que no vuelve a pedirla. */
export function useConsulta() {
  const { consultaId = '' } = useParams()
  const consulta = useQuery({
    queryKey: ['consulta', consultaId],
    queryFn: () => api.get<Consulta>(`consultas/${consultaId}/`),
  })
  return { consultaId, consulta: consulta.data, pacienteId: consulta.data?.paciente ?? '' }
}
