import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Plus, Search } from 'lucide-react'
import { Link } from 'react-router'
import { api } from '@/api/cliente'
import { mensajeDe } from '@/componentes/errores'
import { Selector } from '@/componentes/CamposExtra'
import { formatearFecha } from '@/componentes/formato'
import { Button } from '@/components/ui/button'
import { iniciales, textoEdad } from './edad'
import { Fichas, useEtiquetas } from './SelectorEtiquetas'
import type { Pagina, PacienteLista } from './tipos'

const POR_PAGINA = 20

/** Avatar con las iniciales: la foto llega cuando se pueda subir al bucket privado. */
export function Avatar({ nombres, apellidos }: { nombres: string; apellidos: string }) {
  return (
    <span
      aria-hidden
      className="grid size-9 shrink-0 place-items-center rounded-pildora bg-salvia text-xs font-semibold text-bosque"
    >
      {iniciales(nombres, apellidos)}
    </span>
  )
}

export default function Listado() {
  const [busqueda, setBusqueda] = useState('')
  const [etiqueta, setEtiqueta] = useState('')
  const [estado, setEstado] = useState<'activo' | 'archivado'>('activo')
  const [pagina, setPagina] = useState(1)
  const { data: etiquetas = [] } = useEtiquetas()

  const { data, error, isPending, isFetching } = useQuery({
    queryKey: ['pacientes', { busqueda, etiqueta, estado, pagina }],
    queryFn: () =>
      api.get<Pagina<PacienteLista>>('pacientes/', {
        consulta: { q: busqueda.trim(), etiqueta, estado, page: pagina, page_size: POR_PAGINA },
      }),
    placeholderData: keepPreviousData,
  })

  const total = data?.count ?? 0
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA))
  const filtrando = busqueda.trim() !== '' || etiqueta !== ''

  function cambiar<T>(poner: (v: T) => void) {
    return (valor: T) => {
      poner(valor)
      setPagina(1)
    }
  }

  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-5 p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-bosque">Pacientes</h1>
        <Button render={<Link to="/pacientes/nuevo" />} nativeButton={false}>
          <Plus aria-hidden /> Nuevo paciente
        </Button>
      </header>

      <form
        role="search"
        aria-label="Buscar pacientes"
        onSubmit={(e) => e.preventDefault()}
        className="grid gap-3 rounded-tarjeta border border-linea bg-white p-4 sm:grid-cols-[1fr_14rem_12rem]"
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor="buscar-paciente" className="text-sm font-medium text-tinta">
            Buscar
          </label>
          <div className="relative">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-secundario"
            />
            <input
              id="buscar-paciente"
              type="search"
              value={busqueda}
              onChange={(e) => cambiar(setBusqueda)(e.target.value)}
              placeholder="Nombre, apellido o DNI"
              className="h-10 w-full rounded-campo border border-linea bg-white pr-3 pl-9 text-sm outline-none focus-visible:border-verde focus-visible:ring-3 focus-visible:ring-verde/30"
            />
          </div>
        </div>
        <Selector
          etiqueta="Etiqueta"
          value={etiqueta}
          onChange={(e) => cambiar(setEtiqueta)(e.target.value)}
        >
          <option value="">Todas</option>
          {etiquetas.map((e) => (
            <option key={e.id} value={e.id}>
              {e.nombre}
            </option>
          ))}
        </Selector>
        <Selector
          etiqueta="Estado"
          value={estado}
          onChange={(e) => cambiar(setEstado)(e.target.value as 'activo' | 'archivado')}
        >
          <option value="activo">Activos</option>
          <option value="archivado">Archivados</option>
        </Selector>
      </form>

      {error ? (
        <p role="alert" className="text-error">
          {mensajeDe(error)}
        </p>
      ) : isPending ? (
        <p role="status" className="text-secundario">
          Cargando pacientes…
        </p>
      ) : total === 0 ? (
        <div className="rounded-tarjeta border border-dashed border-linea bg-white p-10 text-center">
          <p className="font-medium text-tinta">
            {filtrando
              ? 'Ningún paciente coincide con tu búsqueda.'
              : estado === 'archivado'
                ? 'No tienes pacientes archivados.'
                : 'Aún no tienes pacientes.'}
          </p>
          {!filtrando && estado === 'activo' && (
            <p className="mt-1 text-sm text-secundario">
              Registra al primero con «Nuevo paciente».
            </p>
          )}
        </div>
      ) : (
        <div
          className="overflow-x-auto rounded-tarjeta border border-linea bg-white"
          aria-busy={isFetching}
        >
          <table className="w-full min-w-[44rem] text-left text-sm">
            <caption className="sr-only">Lista de pacientes</caption>
            <thead className="border-b border-linea bg-fondo text-secundario">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Paciente
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Edad
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Etiquetas
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Cumplimiento
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Última consulta
                </th>
              </tr>
            </thead>
            <tbody>
              {data?.results.map((p) => (
                <tr
                  key={p.id}
                  className="border-b border-linea/60 last:border-0 hover:bg-salvia/30"
                >
                  <td className="px-4 py-3">
                    <Link
                      to={`/pacientes/${p.id}`}
                      className="flex items-center gap-3 font-medium text-bosque outline-none hover:underline focus-visible:ring-2 focus-visible:ring-verde"
                    >
                      <Avatar nombres={p.nombres} apellidos={p.apellidos} />
                      {p.nombre_completo}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{textoEdad(p.edad)}</td>
                  <td className="px-4 py-3">
                    <Fichas nombres={p.etiquetas.map((e) => e.nombre)} />
                  </td>
                  <td className="px-4 py-3 text-secundario">
                    {p.cumplimiento === null ? 'Sin datos' : `${Math.round(p.cumplimiento)} %`}
                  </td>
                  <td className="px-4 py-3">{formatearFecha(p.ultima_consulta)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {total > POR_PAGINA && (
        <nav aria-label="Páginas" className="flex items-center justify-between text-sm">
          <span className="text-secundario">
            Página {pagina} de {paginas} · {total} pacientes
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              disabled={pagina <= 1}
              onClick={() => setPagina((p) => p - 1)}
            >
              Anterior
            </Button>
            <Button
              variant="outline"
              disabled={pagina >= paginas}
              onClick={() => setPagina((p) => p + 1)}
            >
              Siguiente
            </Button>
          </div>
        </nav>
      )}
    </section>
  )
}
