import { Link } from 'react-router'
import { useSesion } from '@/app/sesion/useSesion'
import { mensajeDe } from '@/componentes/errores'
import { formatearHora } from '@/componentes/formato'
import { TituloVista, Vista } from '@/componentes/Vista'
import { Button } from '@/components/ui/button'
import { useCitasDia } from './citasDia'

export default function Inicio() {
  const { usuario } = useSesion()
  const citas = useCitasDia(usuario?.id)
  const nombre = usuario?.nutricionista?.nombres ?? usuario?.correo

  return (
    <Vista ancho="ancha">
      <div className="space-y-2">
        <TituloVista>Inicio</TituloVista>
        <p className="text-lg text-tinta">Hola, {nombre}</p>
      </div>
      <nav aria-label="Accesos rápidos" className="flex flex-wrap gap-3">
        <Link className="rounded-campo bg-verde px-4 py-2 text-sm font-medium text-white focus-visible:ring-2" to="/agenda">Agenda</Link>
        <Link className="rounded-campo bg-verde px-4 py-2 text-sm font-medium text-white focus-visible:ring-2" to="/pacientes">Pacientes</Link>
      </nav>
      <section aria-labelledby="citas-hoy" className="space-y-4 rounded-panel bg-white p-5">
        <h2 id="citas-hoy" className="text-xl font-semibold text-bosque">Citas de hoy</h2>
        {citas.isPending ? (
          <p role="status" className="text-secundario">Cargando citas…</p>
        ) : citas.isError ? (
          <div role="alert" className="space-y-3">
            <p className="text-secundario">{mensajeDe(citas.error)}</p>
            <Button type="button" onClick={() => void citas.refetch()}>Reintentar</Button>
          </div>
        ) : citas.data.length === 0 ? (
          <p className="text-secundario">No tienes citas para hoy.</p>
        ) : (
          <ul aria-label="Citas de hoy" className="divide-y divide-fondo">
            {citas.data.map((cita) => (
              <li key={cita.id} className="flex items-center gap-4 py-3 text-tinta">
                <time dateTime={cita.inicio} className="font-semibold text-bosque">{formatearHora(cita.inicio)}</time>
                <span>{cita.paciente_nombre}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Vista>
  )
}
