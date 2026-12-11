import { useQuery } from '@tanstack/react-query'
import { api } from '@/api/cliente'
import { Campo } from '@/componentes/Campo'
import { ModuloAutoguardado, aNumero } from './ModuloAutoguardado'
import { AreaTexto, Tarjeta, filas } from './ui'
import type { CondicionCatalogo, HistoriaClinica } from './tipos'

function Lista<T extends object>({
  titulo,
  items,
  vacio,
  campos,
  alCambiar,
}: {
  titulo: string
  items: T[]
  vacio: T
  campos: { clave: keyof T & string; etiqueta: string; numero?: boolean; lista?: string }[]
  alCambiar: (nuevos: T[]) => void
}) {
  return (
    <Tarjeta titulo={titulo}>
      <div className="flex flex-col gap-3">
        {items.map((it, i) => (
          <div key={`${i}-${items.length}`} className="flex flex-wrap items-end gap-2">
            {campos.map((c) => (
              <Campo
                key={c.clave}
                etiqueta={c.etiqueta}
                list={c.lista}
                inputMode={c.numero ? 'numeric' : undefined}
                defaultValue={(it[c.clave] as string | number | null) ?? ''}
                onChange={(e) =>
                  alCambiar(
                    items.map((x, j) =>
                      j === i
                        ? { ...x, [c.clave]: c.numero ? aNumero(e.target.value) : e.target.value }
                        : x,
                    ),
                  )
                }
              />
            ))}
            <button
              type="button"
              className="h-10 px-2 text-sm text-error"
              onClick={() => alCambiar(items.filter((_, j) => j !== i))}
            >
              Quitar
            </button>
          </div>
        ))}
        <button
          type="button"
          className="self-start rounded-campo border border-linea px-3 py-1.5 text-sm"
          onClick={() => alCambiar([...items, vacio])}
        >
          Agregar
        </button>
      </div>
    </Tarjeta>
  )
}

export function HistoriaClinicaPantalla() {
  const catalogo = useQuery({
    queryKey: ['condiciones'],
    queryFn: () =>
      api.get<CondicionCatalogo[] | { results: CondicionCatalogo[] }>('condiciones/', {
        consulta: { page_size: 100 },
      }),
  })
  const todas = filas(catalogo.data)
  return (
    <ModuloAutoguardado<HistoriaClinica>
      ruta="historia-clinica"
      numero="1.2"
      titulo="Historia clínica"
    >
      {({ valor, cambiar }) => (
        <div className="flex flex-col gap-4">
          <datalist id="enfermedades">
            {todas
              .filter((c) => c.tipo === 'enfermedad')
              .map((c) => (
                <option key={c.id} value={c.nombre} />
              ))}
          </datalist>
          <datalist id="cirugias">
            {todas
              .filter((c) => c.tipo === 'cirugía')
              .map((c) => (
                <option key={c.id} value={c.nombre} />
              ))}
          </datalist>
          <Tarjeta>
            <div className="flex flex-col gap-3">
              <AreaTexto
                etiqueta="Motivo de consulta"
                defaultValue={valor.motivo}
                onChange={(e) => cambiar({ motivo: e.target.value })}
              />
              <AreaTexto
                etiqueta="Antecedentes personales"
                defaultValue={valor.antecedentes_personales}
                onChange={(e) => cambiar({ antecedentes_personales: e.target.value })}
              />
            </div>
          </Tarjeta>
          <Lista
            titulo="Enfermedades diagnosticadas"
            items={valor.condiciones}
            vacio={{ condicion: '', anio_diagnostico: null }}
            campos={[
              { clave: 'condicion', etiqueta: 'Enfermedad', lista: 'enfermedades' },
              { clave: 'anio_diagnostico', etiqueta: 'Año', numero: true },
            ]}
            alCambiar={(condiciones) => cambiar({ condiciones })}
          />
          <Lista
            titulo="Cirugías"
            items={valor.cirugias}
            vacio={{ nombre: '', anio: null }}
            campos={[
              { clave: 'nombre', etiqueta: 'Cirugía', lista: 'cirugias' },
              { clave: 'anio', etiqueta: 'Año', numero: true },
            ]}
            alCambiar={(cirugias) => cambiar({ cirugias })}
          />
          <Lista
            titulo="Antecedentes familiares"
            items={valor.antecedentes_familiares}
            vacio={{ condicion: '', parentesco: '' }}
            campos={[
              { clave: 'condicion', etiqueta: 'Enfermedad', lista: 'enfermedades' },
              { clave: 'parentesco', etiqueta: 'Parentesco' },
            ]}
            alCambiar={(antecedentes_familiares) => cambiar({ antecedentes_familiares })}
          />
        </div>
      )}
    </ModuloAutoguardado>
  )
}
