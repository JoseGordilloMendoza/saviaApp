import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/cliente'
import { Campo } from '@/componentes/Campo'
import { mensajeDe } from '@/componentes/errores'
import { useConsulta } from './useConsulta'
import { Tarjeta, filas } from './ui'
import type { Medicamento, Suplemento } from './tipos'

type Item = Medicamento | Suplemento
interface Columna {
  clave: string
  etiqueta: string
}

function Bloque<T extends Item>({
  titulo,
  ruta,
  columnas,
}: {
  titulo: string
  ruta: 'medicamentos' | 'suplementos'
  columnas: Columna[]
}) {
  const { consultaId } = useConsulta()
  const cliente = useQueryClient()
  const clave = ['items', consultaId, ruta]
  const lista = useQuery({
    queryKey: clave,
    queryFn: () =>
      api.get<T[] | { results: T[] }>(`consultas/${consultaId}/${ruta}/`, {
        consulta: { page_size: 100 },
      }),
  })
  const [borrador, setBorrador] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const refrescar = () => cliente.invalidateQueries({ queryKey: clave })
  const agregar = useMutation({
    mutationFn: () => api.post(`consultas/${consultaId}/${ruta}/`, borrador),
    onSuccess: () => {
      setBorrador({})
      setError(null)
      void refrescar()
    },
    onError: (e) => setError(mensajeDe(e)),
  })
  const quitar = useMutation({
    mutationFn: (id: string) => api.eliminar(`consultas/${consultaId}/${ruta}/${id}/`),
    onSuccess: () => void refrescar(),
    onError: (e) => setError(mensajeDe(e)),
  })
  const editar = useMutation({
    mutationFn: (p: { item: T; campo: string; valor: string }) =>
      api.patch(`consultas/${consultaId}/${ruta}/${p.item.id}/`, {
        [p.campo]: p.valor,
        version: p.item.version,
      }),
    onSuccess: () => void refrescar(),
    onError: (e) => setError(mensajeDe(e)),
  })
  const items = filas(lista.data)
  return (
    <Tarjeta titulo={titulo}>
      {error && (
        <p role="alert" className="mb-2 text-sm text-error">
          {error}
        </p>
      )}
      <div className="flex flex-col gap-3">
        {items.length === 0 && <p className="text-sm text-secundario">Aún no hay registros.</p>}
        {items.map((it) => (
          <div key={`${it.id}-${it.version}`} className="flex flex-wrap items-end gap-2">
            {columnas.map((c) => (
              <Campo
                key={c.clave}
                etiqueta={c.etiqueta}
                defaultValue={(it as unknown as Record<string, string>)[c.clave] ?? ''}
                onBlur={(e) => {
                  if (e.target.value !== ((it as unknown as Record<string, string>)[c.clave] ?? ''))
                    editar.mutate({ item: it, campo: c.clave, valor: e.target.value })
                }}
              />
            ))}
            <button
              type="button"
              className="h-10 px-2 text-sm text-error"
              onClick={() => quitar.mutate(it.id)}
            >
              Quitar
            </button>
          </div>
        ))}
        <form
          className="flex flex-wrap items-end gap-2 border-t border-linea pt-3"
          onSubmit={(e) => {
            e.preventDefault()
            agregar.mutate()
          }}
        >
          {columnas.map((c) => (
            <Campo
              key={c.clave}
              etiqueta={c.etiqueta}
              value={borrador[c.clave] ?? ''}
              onChange={(e) => setBorrador({ ...borrador, [c.clave]: e.target.value })}
            />
          ))}
          <button
            type="submit"
            className="h-10 rounded-campo bg-bosque px-3 text-sm text-white"
            disabled={agregar.isPending}
          >
            Agregar
          </button>
        </form>
      </div>
    </Tarjeta>
  )
}

export function MedicamentosPantalla() {
  return (
    <section className="flex flex-col gap-5 p-6">
      <h2 className="text-xl font-semibold text-bosque">1.3 Medicamentos y suplementos</h2>
      <Bloque<Medicamento>
        titulo="Medicamentos"
        ruta="medicamentos"
        columnas={[
          { clave: 'nombre_generico', etiqueta: 'Nombre genérico' },
          { clave: 'marca', etiqueta: 'Marca' },
          { clave: 'dosis', etiqueta: 'Dosis' },
          { clave: 'frecuencia', etiqueta: 'Frecuencia' },
          { clave: 'horario', etiqueta: 'Horario' },
          { clave: 'tiempo_uso', etiqueta: 'Tiempo de uso' },
        ]}
      />
      <Bloque<Suplemento>
        titulo="Suplementos"
        ruta="suplementos"
        columnas={[
          { clave: 'tipo', etiqueta: 'Tipo' },
          { clave: 'descripcion', etiqueta: 'Descripción' },
          { clave: 'cantidad', etiqueta: 'Cantidad' },
          { clave: 'frecuencia', etiqueta: 'Frecuencia' },
          { clave: 'tiempo_uso', etiqueta: 'Tiempo de uso' },
        ]}
      />
    </section>
  )
}
