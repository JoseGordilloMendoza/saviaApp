import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/api/cliente'

interface CitaDia {
  id: string
  inicio: string
  paciente_nombre: string
}

interface PaginaCitas {
  results: CitaDia[]
  next: string | null
}

const fechaLima = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit',
})

export function diaEnLima(ahora = new Date()): string {
  const partes = Object.fromEntries(fechaLima.formatToParts(ahora).map(({ type, value }) => [type, value]))
  return `${partes.year}-${partes.month}-${partes.day}`
}

async function cargarCitasDia(dia: string): Promise<CitaDia[]> {
  const citas: CitaDia[] = []
  let pagina: string | null = '1'
  const visitadas = new Set<string>()
  while (pagina) {
    if (visitadas.has(pagina)) throw new Error('La paginación de citas no es válida.')
    visitadas.add(pagina)
    const parametros = new URLSearchParams({ desde: dia, hasta: dia, page: pagina })
    const respuesta: PaginaCitas = await api.get(`citas/?${parametros}`)
    citas.push(...respuesta.results)
    pagina = respuesta.next ? new URL(respuesta.next, 'http://localhost').searchParams.get('page') : null
  }
  return citas.sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio))
}

export function useCitasDia(usuarioId: string | undefined) {
  const [dia, setDia] = useState(diaEnLima)
  useEffect(() => {
    const actualizar = () => setDia(diaEnLima())
    actualizar()
    const intervalo = window.setInterval(actualizar, 30_000)
    window.addEventListener('focus', actualizar)
    return () => {
      window.clearInterval(intervalo)
      window.removeEventListener('focus', actualizar)
    }
  }, [])
  return useQuery({
    queryKey: ['inicio-citas', usuarioId, dia],
    queryFn: () => cargarCitasDia(dia),
    enabled: Boolean(usuarioId),
    retry: false,
  })
}
