import type { Cita } from './citas'
import { textoEdad } from '@/modulos/pacientes/edad'
import { Trash2 } from 'lucide-react'
import { diaEnLima } from '@/modulos/inicio/citasDia'

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-PE', {
    timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit', hour12: false,
  })
const horaLima = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'America/Lima', hour: '2-digit', hourCycle: 'h23',
})
const fechaCalendario = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Las citas se ubican en la hora de inicio y conservan su intervalo completo. */
export function CuadriculaAgenda({
  dias,
  citas,
  quitar,
}: {
  dias: Date[]
  citas: Cita[]
  quitar: (id: string) => void
}) {
  const horas = new Set(Array.from({ length: 12 }, (_, i) => i + 8))
  const ordenadas = [...citas].sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio))
  const porHorario = ordenadas.map((c) => ({
    cita: c,
    dia: diaEnLima(new Date(c.inicio)),
    hora: Number(horaLima.format(new Date(c.inicio))),
  }))
  porHorario.forEach((c) => horas.add(c.hora))
  return (
    <div className="overflow-x-auto rounded-tarjeta border border-linea bg-white">
      <table className="w-full border-collapse text-left text-sm">
        <caption className="sr-only">Agenda por día y hora</caption>
        <thead className="bg-fondo text-secundario">
          <tr>
            <th scope="col" className="border-b border-linea p-3">Hora</th>
            {dias.map((dia) => (
              <th
                key={dia.toDateString()}
                scope="col"
                className="min-w-40 border-b border-l border-linea p-3 font-medium"
              >
                {DIAS[dia.getDay()]} {dia.getDate()}/{dia.getMonth() + 1}
                {!porHorario.some((c) => c.dia === fechaCalendario(dia)) && (
                  <span className="block text-xs font-normal text-secundario">Sin citas</span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...horas].sort((a, b) => a - b).map((h) => (
            <tr key={h}>
              <th scope="row" className="border-b border-linea p-3 align-top font-medium text-secundario">
                {String(h).padStart(2, '0')}:00
              </th>
              {dias.map((dia) => {
                const delHorario = porHorario.filter((c) => c.dia === fechaCalendario(dia) && c.hora === h)
                return (
                  <td key={dia.toDateString()} className="border-b border-l border-linea p-2 align-top">
                    {delHorario.map(({ cita: c }) => (
                      <div key={c.id} className="mb-1 rounded-campo border border-linea bg-salvia/30 p-2">
                        <p className="font-medium text-tinta">{hora(c.inicio)}–{hora(c.fin)}</p>
                        <p>{c.paciente_nombre} · {textoEdad(c.paciente_edad)}</p>
                        {c.nota && <p className="text-secundario">{c.nota}</p>}
                        <button
                          type="button"
                          aria-label={`Quitar la cita de ${c.paciente_nombre}`}
                          className="mt-1 rounded-campo p-1 text-secundario hover:bg-crema"
                          onClick={() => quitar(c.id)}
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </button>
                      </div>
                    ))}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
