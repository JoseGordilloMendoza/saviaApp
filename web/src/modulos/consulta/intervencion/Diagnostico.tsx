import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/cliente'
import { mensajeDe } from '@/componentes/errores'
import { ModuloAutoguardado, Provisional } from '../clinicos/ModuloAutoguardado'
import { useConsulta } from '../clinicos/useConsulta'
import { AreaTexto, Tarjeta } from '../clinicos/ui'
import type { DiagnosticoPES } from './tipos'

const MOTIVOS: Record<string, string> = {
  solo_adultos: 'El borrador automático es solo para adultos.',
  faltan_datos: 'Faltan peso o talla para proponer un borrador.',
  sin_hallazgos: 'Con los datos actuales no hay hallazgos que proponer.',
}

export function DiagnosticoPantalla() {
  const { consultaId } = useConsulta()
  const cliente = useQueryClient()
  const confirmar = useMutation({
    mutationFn: () => api.post(`consultas/${consultaId}/diagnostico/confirmar/`, {}),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['modulo', consultaId, 'diagnostico'] }),
  })
  return (
    <ModuloAutoguardado<DiagnosticoPES>
      ruta="diagnostico"
      numero="4.1"
      titulo="Diagnóstico PES"
      aviso={<Provisional duda="P-09" />}
    >
      {({ valor, cambiar }) => {
        const borrador = valor.borrador_automatico
        return (
          <div className="grid gap-4 lg:grid-cols-2">
            <Tarjeta titulo="Problema, etiología y signos (PES)">
              <div className="flex flex-col gap-3">
                <AreaTexto
                  etiqueta="Problema"
                  defaultValue={valor.problema}
                  onChange={(e) => cambiar({ problema: e.target.value })}
                />
                <AreaTexto
                  etiqueta="Etiología (causa)"
                  defaultValue={valor.etiologia}
                  onChange={(e) => cambiar({ etiologia: e.target.value })}
                />
                <AreaTexto
                  etiqueta="Signos y síntomas"
                  defaultValue={valor.signos_sintomas}
                  onChange={(e) => cambiar({ signos_sintomas: e.target.value })}
                />
                <AreaTexto
                  etiqueta="Objetivo"
                  defaultValue={valor.objetivo}
                  onChange={(e) => cambiar({ objetivo: e.target.value })}
                />
                <AreaTexto
                  etiqueta="Metas (una por línea)"
                  defaultValue={valor.metas.join('\n')}
                  onChange={(e) => cambiar({ metas: e.target.value.split('\n') })}
                />
              </div>
              <div className="mt-4 flex items-center gap-3">
                <button
                  type="button"
                  className="h-10 rounded-campo bg-bosque px-3 text-sm text-white"
                  onClick={() => confirmar.mutate()}
                  disabled={confirmar.isPending || valor.estado === 'confirmado'}
                >
                  Confirmar diagnóstico
                </button>
                <span className="text-sm text-secundario">
                  Estado: {valor.estado === 'confirmado' ? 'confirmado' : 'borrador'}
                </span>
              </div>
              {confirmar.error && (
                <p role="alert" className="mt-2 text-sm text-error">
                  {mensajeDe(confirmar.error)}
                </p>
              )}
            </Tarjeta>
            <Tarjeta titulo="Borrador automático">
              {borrador.disponible ? (
                <div className="flex flex-col gap-2 text-sm">
                  <p>
                    <strong>Problema:</strong> {borrador.problema}
                  </p>
                  <p>
                    <strong>Signos y síntomas:</strong> {borrador.signos_sintomas}
                  </p>
                  <p className="text-secundario">
                    Es una propuesta con los datos medidos. La causa y el diagnóstico los define tú.
                  </p>
                  <button
                    type="button"
                    className="h-10 w-fit rounded-campo border border-linea px-3"
                    onClick={() =>
                      cambiar({
                        problema: borrador.problema ?? '',
                        signos_sintomas: borrador.signos_sintomas ?? '',
                      })
                    }
                  >
                    Usar este borrador
                  </button>
                </div>
              ) : (
                <p className="text-sm text-secundario">
                  {MOTIVOS[borrador.motivo ?? ''] ?? 'No hay borrador disponible.'}
                </p>
              )}
            </Tarjeta>
          </div>
        )
      }}
    </ModuloAutoguardado>
  )
}
