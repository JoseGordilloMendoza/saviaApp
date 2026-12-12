import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/cliente'
import { mensajeDe } from '@/componentes/errores'
import { ListaHistoria } from './ListaHistoria'
import { ModuloAutoguardado, aNumero } from './ModuloAutoguardado'
import { AreaTexto, Tarjeta, filas } from './ui'
import type { CondicionCatalogo, HistoriaClinica } from './tipos'

const PARENTESCOS: [string, string][] = [
  ['madre', 'Madre'],
  ['padre', 'Padre'],
  ['hermano/a', 'Hermano/a'],
  ['tío/a', 'Tío/a'],
  ['primo/a', 'Primo/a'],
  ['abuelo/a', 'Abuelo/a'],
]

/** El año solo se envía cuando ya tiene sus cuatro cifras. */
const anio = (texto: string) => (texto.trim().length === 4 ? aNumero(texto) : null)

/** Sugerencias de un tipo y «Agregar»: la condición nueva queda para las próximas consultas. */
function useCatalogo(tipo: CondicionCatalogo['tipo']) {
  const cliente = useQueryClient()
  const lista = useQuery({
    queryKey: ['condiciones', tipo],
    queryFn: () =>
      api.get<CondicionCatalogo[] | { results: CondicionCatalogo[] }>('condiciones/', {
        consulta: { tipo },
      }),
  })
  const agregar = useMutation({
    mutationFn: (nombre: string) => api.post('condiciones/', { nombre, tipo }),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['condiciones', tipo] }),
  })
  return {
    nombres: filas(lista.data).map((c) => c.nombre),
    agregar: agregar.mutate,
    error: agregar.error,
  }
}

/** Historia clínica en el orden que pide FR-016. */
export function HistoriaClinicaPantalla() {
  const enfermedades = useCatalogo('enfermedad')
  const cirugias = useCatalogo('cirugía')
  const error = enfermedades.error ?? cirugias.error
  return (
    <ModuloAutoguardado<HistoriaClinica>
      ruta="historia-clinica"
      numero="1.2"
      titulo="Historia clínica"
    >
      {({ valor, cambiar }) => (
        <div className="flex flex-col gap-4">
          {error && (
            <p role="alert" className="text-sm text-error">
              {mensajeDe(error)}
            </p>
          )}
          <Tarjeta>
            <AreaTexto
              etiqueta="Motivo de consulta"
              rows={4}
              defaultValue={valor.motivo}
              onChange={(e) => cambiar({ motivo: e.target.value })}
            />
          </Tarjeta>
          <ListaHistoria
            titulo="Cirugías previas"
            anadir="Añadir cirugía"
            columnas={[
              { clave: 'nombre', etiqueta: 'Cirugía', sugerencias: cirugias.nombres },
              { clave: 'anio', etiqueta: 'Año', numero: true },
            ]}
            iniciales={valor.cirugias}
            convertir={(f) =>
              f.nombre.trim() ? { nombre: f.nombre.trim(), anio: anio(f.anio) } : null
            }
            alCambiar={(lista) => cambiar({ cirugias: lista })}
            alSugerir={cirugias.agregar}
          />
          <Tarjeta>
            <AreaTexto
              etiqueta="Antecedentes personales"
              rows={4}
              defaultValue={valor.antecedentes_personales}
              onChange={(e) => cambiar({ antecedentes_personales: e.target.value })}
            />
          </Tarjeta>
          <ListaHistoria
            titulo="Antecedentes familiares"
            anadir="Añadir antecedente familiar"
            columnas={[
              { clave: 'condicion', etiqueta: 'Enfermedad', sugerencias: enfermedades.nombres },
              { clave: 'parentesco', etiqueta: 'Parentesco', opciones: PARENTESCOS },
            ]}
            iniciales={valor.antecedentes_familiares}
            convertir={(f) =>
              f.condicion.trim() && f.parentesco
                ? { condicion: f.condicion.trim(), parentesco: f.parentesco }
                : null
            }
            alCambiar={(lista) => cambiar({ antecedentes_familiares: lista })}
            alSugerir={enfermedades.agregar}
          />
          <ListaHistoria
            titulo="Condición de salud actual"
            anadir="Añadir condición"
            columnas={[
              { clave: 'condicion', etiqueta: 'Condición', sugerencias: enfermedades.nombres },
              { clave: 'anio_diagnostico', etiqueta: 'Año de diagnóstico', numero: true },
            ]}
            iniciales={valor.condiciones}
            convertir={(f) =>
              f.condicion.trim()
                ? { condicion: f.condicion.trim(), anio_diagnostico: anio(f.anio_diagnostico) }
                : null
            }
            alCambiar={(condiciones) => cambiar({ condiciones })}
            alSugerir={enfermedades.agregar}
          />
        </div>
      )}
    </ModuloAutoguardado>
  )
}
