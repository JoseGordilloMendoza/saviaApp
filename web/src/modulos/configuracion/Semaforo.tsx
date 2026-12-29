import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/cliente'
import { Campo } from '@/componentes/Campo'
import { mensajeDe } from '@/componentes/errores'
import { Button } from '@/components/ui/button'
import { Tarjeta } from '../consulta/clinicos/ui'
import type { ConfiguracionSemaforo } from '../consulta/intervencion/tipos'

/** Editor compartido por Configuración y el plan de alimentación. */
export function Semaforo() {
  const cliente = useQueryClient()
  const config = useQuery({
    queryKey: ['semaforo'],
    queryFn: () => api.get<ConfiguracionSemaforo>('configuracion/semaforo/'),
    retry: false,
  })
  const [inferior, setInferior] = useState<string | null>(null)
  const [superior, setSuperior] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [guardado, setGuardado] = useState(false)
  const guardar = useMutation({
    mutationFn: (datos: ConfiguracionSemaforo) => api.patch<ConfiguracionSemaforo>('configuracion/semaforo/', datos),
    onSuccess: (datos) => {
      cliente.setQueryData(['semaforo'], datos)
      setError(null)
      setInferior(null)
      setSuperior(null)
      setGuardado(true)
      void cliente.invalidateQueries({ queryKey: ['plan'] })
    },
    onError: (e) => { setGuardado(false); setError(mensajeDe(e)) },
  })

  function enviar() {
    if (!config.data) return
    setGuardado(false)
    const leer = (valor: string | number) => {
      const texto = String(valor).trim().replace(',', '.')
      return /^\d+(\.\d)?$/.test(texto) ? Number(texto) : NaN
    }
    const bajo = leer(inferior ?? config.data.limite_inferior)
    const alto = leer(superior ?? config.data.limite_superior)
    if (!(bajo > 0 && bajo < 90 && alto > 110 && alto <= 300)) {
      setError('Ingresa un límite inferior entre 0 y 90, y uno superior mayor que 110 y hasta 300. Usa hasta un decimal.')
      return
    }
    setError(null)
    guardar.mutate({ limite_inferior: bajo, limite_superior: alto, version: config.data.version })
  }

  if (config.isPending) return <p role="status">Cargando configuración…</p>
  if (config.isError) return (
    <div role="alert" className="space-y-3">
      <p>{mensajeDe(config.error)}</p>
      <Button type="button" onClick={() => void config.refetch()}>Reintentar</Button>
    </div>
  )
  return (
    <Tarjeta titulo="Configuración · Semáforo">
      <p className="mb-3 text-sm text-secundario">
        El verde va de 90 % a 110 % y no cambia. Los planes ya publicados conservan los límites
        con que se publicaron.
      </p>
      <form onSubmit={(e) => { e.preventDefault(); enviar() }} className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <Campo etiqueta="Límite inferior (menor que 90 %)" inputMode="decimal"
            value={inferior ?? config.data.limite_inferior}
            onChange={(e) => { setInferior(e.target.value); setGuardado(false) }} />
          <Campo etiqueta="Límite superior (mayor que 110 %)" inputMode="decimal"
            value={superior ?? config.data.limite_superior}
            onChange={(e) => { setSuperior(e.target.value); setGuardado(false) }} />
          <Button type="submit" disabled={guardar.isPending}>
            {guardar.isPending ? 'Guardando…' : 'Guardar límites'}
          </Button>
        </div>
        {error && <p role="alert" className="text-sm text-error">{error}</p>}
        {guardar.isError && (
          <Button type="button" variant="outline" onClick={() => {
            void config.refetch().then((r) => {
              if (r.isSuccess) {
                setInferior(null); setSuperior(null); setError(null); guardar.reset()
              }
            })
          }}>Recargar límites guardados</Button>
        )}
        {guardado && <p role="status" className="text-sm text-verde">Límites guardados.</p>}
      </form>
    </Tarjeta>
  )
}
