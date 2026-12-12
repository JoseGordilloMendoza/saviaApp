import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/api/cliente'
import { Campo } from '@/componentes/Campo'
import { leerNumero } from '@/componentes/formato'
import { Selector, filas } from './clinicos/ui'

/** Lo que se envía a la API para agregar una línea al recordatorio o a una comida del plan. */
export type ComidaElegida =
  | { tipo: 'alimento'; alimento: string; cantidad_g: number }
  | { tipo: 'receta'; receta: string; porciones: number }

interface Resultado {
  id: string
  nombre: string
  estado?: string
}

interface Props {
  agregar: (elegida: ComidaElegida, alTerminar: () => void) => void
  ocupado: boolean
}

/**
 * Busca un alimento (por peso neto) o una receta propia (por porciones) y la agrega al tocarla.
 * Los alimentos se buscan desde dos letras; las recetas, que son pocas, se ofrecen desde el inicio.
 */
export function BuscadorComida({ agregar, ocupado }: Props) {
  const [tipo, setTipo] = useState<ComidaElegida['tipo']>('alimento')
  const [texto, setTexto] = useState('')
  const [cantidad, setCantidad] = useState('')
  const esReceta = tipo === 'receta'
  const q = texto.trim()

  const resultados = useQuery({
    queryKey: [esReceta ? 'recetas-busqueda' : 'alimentos-busqueda', q],
    queryFn: () =>
      api.get<Resultado[] | { results: Resultado[] }>(esReceta ? 'recetas/' : 'alimentos/', {
        consulta: { q: q || undefined, page_size: 8 },
      }),
    enabled: esReceta || q.length >= 2,
  })
  const lista = esReceta || q.length >= 2 ? filas(resultados.data) : []
  const valor = leerNumero(cantidad) ?? 0

  const elegir = (id: string) =>
    agregar(
      esReceta
        ? { tipo: 'receta', receta: id, porciones: valor }
        : { tipo: 'alimento', alimento: id, cantidad_g: valor },
      () => setTexto(''),
    )

  return (
    <div className="flex flex-wrap items-end gap-2">
      <Selector
        etiqueta="Qué agregar"
        value={tipo}
        onChange={(e) => {
          setTipo(e.target.value as ComidaElegida['tipo'])
          setTexto('')
          setCantidad('')
        }}
      >
        <option value="alimento">Alimento</option>
        <option value="receta">Receta</option>
      </Selector>
      <Campo
        etiqueta={esReceta ? 'Buscar receta' : 'Buscar alimento'}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
      />
      <Campo
        etiqueta={esReceta ? 'Porciones' : 'Peso neto (g)'}
        inputMode="decimal"
        value={cantidad}
        onChange={(e) => setCantidad(e.target.value)}
      />
      <ul className="flex w-full flex-wrap gap-2">
        {lista.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              className="min-h-9 rounded-pildora border border-linea px-3 text-sm hover:bg-crema disabled:opacity-50"
              disabled={!(valor > 0) || ocupado}
              onClick={() => elegir(r.id)}
            >
              {r.nombre}
              {r.estado && <span className="text-secundario"> ({r.estado})</span>}
            </button>
          </li>
        ))}
      </ul>
      <p className="w-full text-xs text-secundario">
        {esReceta && resultados.isSuccess && lista.length === 0
          ? 'No tienes recetas con ese nombre. Se crean en Base de datos · Recetas.'
          : esReceta
            ? 'Escribe las porciones y toca la receta para agregarla.'
            : 'Escribe el peso y toca el alimento para agregarlo.'}
      </p>
    </div>
  )
}
