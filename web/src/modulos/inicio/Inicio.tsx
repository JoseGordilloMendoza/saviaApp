import { useQuery } from '@tanstack/react-query'
import { Archive, CalendarCheck, Plus, Users, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { api } from '@/api/cliente'
import { useSesion } from '@/app/sesion/useSesion'
import { mensajeDe } from '@/componentes/errores'
import { formatearHora } from '@/componentes/formato'
import { TituloVista, Vista } from '@/componentes/Vista'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Tarjeta } from '../consulta/clinicos/ui'
import { iniciales, textoEdad } from '../pacientes/edad'
import type { Pagina, PacienteLista } from '../pacientes/tipos'
import { useCitasDia } from './citasDia'

const fechaLarga = new Intl.DateTimeFormat('es-PE', {
  timeZone: 'America/Lima',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

/** Cuántos pacientes hay en un estado; basta una fila porque la API manda el total. */
function useTotal(estado: 'activo' | 'archivado', usuarioId: string | undefined) {
  return useQuery({
    queryKey: ['pacientes', 'total', usuarioId, estado],
    enabled: Boolean(usuarioId),
    queryFn: () =>
      api.get<Pagina<PacienteLista>>('pacientes/', { consulta: { estado, page_size: 1 } }),
    select: (pagina) => pagina.count,
  })
}

function Cifra({
  icono: Icono,
  nombre,
  valor,
  detalle,
  color,
  a,
}: {
  icono: LucideIcon
  nombre: string
  valor: number | undefined
  detalle?: string
  color: string
  a?: string
}) {
  const contenido = (
    <>
      <span className={cn('grid size-14 shrink-0 place-items-center rounded-pildora', color)}>
        <Icono aria-hidden className="size-7" />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-3xl font-semibold tabular-nums text-bosque">{valor ?? '—'}</span>
        <span className="text-sm font-medium text-tinta">{nombre}</span>
        {detalle && <span className="text-xs text-secundario">{detalle}</span>}
      </span>
    </>
  )
  const estilo = 'flex items-center gap-4 rounded-tarjeta border border-linea bg-white p-4'
  return a ? (
    <Link
      to={a}
      className={cn(
        estilo,
        'outline-none hover:border-verde focus-visible:ring-3 focus-visible:ring-verde/30',
      )}
    >
      {contenido}
    </Link>
  ) : (
    <div className={estilo}>{contenido}</div>
  )
}

/** Primera pantalla: quién soy, a quién atiendo hoy y los accesos de siempre. */
export default function Inicio() {
  const { usuario } = useSesion()
  const perfil = usuario?.nutricionista
  const activos = useTotal('activo', usuario?.id)
  const archivados = useTotal('archivado', usuario?.id)
  const citas = useCitasDia(usuario?.id)
  const deHoy = citas.data ?? []
  const proxima = deHoy.find((c) => new Date(c.fin) > new Date())
  const error = activos.error ?? archivados.error ?? citas.error
  const fecha = fechaLarga.format(new Date())
  // La cuenta guarda el nombre completo en un solo campo: se toman sus dos primeras palabras.
  const [primero = '', segundo = ''] = perfil?.nombres.trim().split(/\s+/) ?? []

  return (
    <Vista ancho="ancha" aria-labelledby="titulo-inicio">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <TituloVista id="titulo-inicio">
            {perfil ? `Hola, ${perfil.nombres}` : 'Inicio'}
          </TituloVista>
          <p className="text-sm text-secundario">
            {fecha.charAt(0).toUpperCase() + fecha.slice(1)}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" render={<Link to="/pacientes" />} nativeButton={false}>
            <Users aria-hidden /> Ir a pacientes
          </Button>
          <Button render={<Link to="/pacientes/nuevo" />} nativeButton={false}>
            <Plus aria-hidden /> Nuevo paciente
          </Button>
        </div>
      </header>

      {error && (
        <div role="alert" className="flex items-center gap-3 text-sm text-error">
          <p>{mensajeDe(error)}</p>
          <Button type="button" variant="outline" onClick={() => {
            if (activos.isError) void activos.refetch()
            if (archivados.isError) void archivados.refetch()
            if (citas.isError) void citas.refetch()
          }}>Reintentar</Button>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <Cifra
          icono={CalendarCheck}
          nombre="Citas de hoy"
          valor={citas.data && deHoy.length}
          detalle={proxima && `Próxima a las ${formatearHora(proxima.inicio)}`}
          color="bg-aji/20 text-bosque"
          a="/agenda"
        />
        <Cifra
          icono={Users}
          nombre="Pacientes activos"
          valor={activos.data}
          color="bg-salvia text-bosque"
          a="/pacientes"
        />
        <Cifra
          icono={Archive}
          nombre="Archivados"
          valor={archivados.data}
          color="bg-crema text-secundario"
        />
      </div>

      <div className="grid items-start gap-3 lg:grid-cols-[2fr_1fr]">
        <Tarjeta titulo="Agenda de hoy">
          {citas.isPending ? (
            <p role="status" className="text-sm text-secundario">
              Cargando citas…
            </p>
          ) : deHoy.length === 0 ? (
            !citas.error && <p className="text-sm text-secundario">No tienes citas hoy.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-linea/60">
              {deHoy.map((c) => (
                <li key={c.id}>
                  <Link
                    to={`/pacientes/${c.paciente}`}
                    className="flex items-center gap-4 rounded-campo px-2 py-2.5 outline-none hover:bg-salvia/30 focus-visible:ring-2 focus-visible:ring-verde"
                  >
                    <span className="w-14 text-lg font-semibold tabular-nums text-bosque">
                      {formatearHora(c.inicio)}
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="font-medium text-tinta">
                        {c.paciente_nombre} · {textoEdad(c.paciente_edad)}
                      </span>
                      {c.nota && <span className="text-sm text-secundario">{c.nota}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link
            to="/agenda"
            className="mt-3 inline-block text-sm font-medium text-verde hover:underline"
          >
            Ver agenda
          </Link>
        </Tarjeta>

        {perfil && (
          <Tarjeta titulo="Mi perfil">
            <div className="flex items-center gap-3">
              <span
                aria-hidden
                className="grid size-16 shrink-0 place-items-center rounded-pildora bg-bosque text-xl font-semibold text-white"
              >
                {iniciales(primero, segundo)}
              </span>
              <div className="min-w-0">
                <p className="font-medium text-tinta">{perfil.nombres}</p>
                <p className="text-sm text-secundario">
                  {perfil.especialidad || 'Especialidad sin registrar'}
                </p>
              </div>
            </div>
            <dl className="mt-3 flex flex-col gap-2 text-sm">
              <div>
                <dt className="text-secundario">Contacto</dt>
                <dd className="text-tinta">{perfil.contacto || 'Sin registrar'}</dd>
              </div>
              <div>
                <dt className="text-secundario">Correo</dt>
                <dd className="break-all text-tinta">{usuario?.correo}</dd>
              </div>
            </dl>
          </Tarjeta>
        )}
      </div>
    </Vista>
  )
}
