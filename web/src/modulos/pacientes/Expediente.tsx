import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { zodResolver } from '@hookform/resolvers/zod'
import { Archive, Copy, KeyRound, Pencil, RotateCcw } from 'lucide-react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { api, ErrorApi } from '@/api/cliente'
import { Campo } from '@/componentes/Campo'
import { aplicarErrores, mensajeDe } from '@/componentes/errores'
import { formatearFecha } from '@/componentes/formato'
import { Button } from '@/components/ui/button'
import { CamposPaciente } from './CamposPaciente'
import { textoEdad } from './edad'
import {
  aCuerpo,
  CAMPOS_PACIENTE,
  deshacerPaciente,
  type DatosPaciente,
  esquemaPaciente,
} from './esquema'
import { Avatar } from './Listado'
import { Fichas, SelectorEtiquetas, useEtiquetas } from './SelectorEtiquetas'
import type { Consulta, CuentaApp, Paciente } from './tipos'

/** Expediente: datos del paciente, edición con control de versión, archivo y cuenta de la app. */
export default function Expediente() {
  const { pacienteId = '' } = useParams()
  const { data, error, isPending } = useQuery({
    queryKey: ['paciente', pacienteId],
    queryFn: () => api.get<Paciente>(`pacientes/${pacienteId}/`),
  })

  if (isPending)
    return (
      <p role="status" className="p-8 text-secundario">
        Cargando el expediente…
      </p>
    )
  if (error)
    return (
      <div className="mx-auto max-w-3xl p-8">
        <p role="alert" className="text-error">
          {error instanceof ErrorApi && error.estado === 404
            ? 'No encontramos a este paciente.'
            : mensajeDe(error)}
        </p>
        <Link to="/pacientes" className="mt-3 inline-block text-verde hover:underline">
          Volver a pacientes
        </Link>
      </div>
    )
  // La clave reinicia el formulario cuando llega una versión nueva del paciente
  return <Ficha key={`${data.id}-${data.version}`} paciente={data} />
}

function Ficha({ paciente }: { paciente: Paciente }) {
  const cliente = useQueryClient()
  const navegar = useNavigate()
  const ubicacion = useLocation()
  const aviso = (ubicacion.state as { aviso?: string } | null)?.aviso
  const [editando, setEditando] = useState(false)
  const [general, setGeneral] = useState<string | null>(null)
  const [confirmando, setConfirmando] = useState(false)
  const archivado = paciente.estado === 'archivado'
  const { data: etiquetas = [] } = useEtiquetas()

  const {
    register,
    handleSubmit,
    setError,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<DatosPaciente>({
    resolver: zodResolver(esquemaPaciente),
    defaultValues: deshacerPaciente(paciente),
  })
  const sexo = useWatch({ control, name: 'sexo' })
  useEffect(() => reset(deshacerPaciente(paciente)), [paciente, reset])

  function refrescar(nuevo: Paciente) {
    cliente.setQueryData(['paciente', paciente.id], nuevo)
    void cliente.invalidateQueries({ queryKey: ['pacientes'] })
  }

  async function guardar(datos: DatosPaciente) {
    setGeneral(null)
    try {
      const nuevo = await api.patch<Paciente>(`pacientes/${paciente.id}/`, {
        ...aCuerpo(datos, { alta: false, menor: paciente.es_menor }),
        version: paciente.version,
      })
      refrescar(nuevo)
      setEditando(false)
    } catch (error) {
      if (error instanceof ErrorApi && error.codigo === 'version_vieja') {
        setGeneral(
          'Otro cambio se guardó antes que el tuyo. Recarga el expediente para ver la versión actual.',
        )
        return
      }
      setGeneral(aplicarErrores(error, setError, CAMPOS_PACIENTE))
    }
  }

  const cambiarEstado = useMutation({
    mutationFn: (accion: 'archivar' | 'restaurar') =>
      api.post<Paciente>(`pacientes/${paciente.id}/${accion}/`),
    onSuccess: (nuevo) => {
      refrescar(nuevo)
      setConfirmando(false)
    },
    onError: (e) => setGeneral(mensajeDe(e)),
  })

  const iniciar = useMutation({
    mutationFn: () => api.post<Consulta>(`pacientes/${paciente.id}/consultas/`, {}),
    onSuccess: (consulta) => navegar(`/consulta/${consulta.id}`),
    onError: (e) => setGeneral(mensajeDe(e)),
  })

  const nombresEtiquetas = (paciente.etiquetas ?? [])
    .map((id) => etiquetas.find((e) => e.id === id)?.nombre)
    .filter((n): n is string => Boolean(n))

  return (
    <section className="mx-auto w-full max-w-3xl p-6">
      <nav aria-label="Ruta" className="mb-2 text-sm">
        <Link to="/pacientes" className="text-verde underline-offset-4 hover:underline">
          Pacientes
        </Link>
      </nav>

      <header className="flex flex-wrap items-center gap-4">
        <Avatar nombres={paciente.nombres} apellidos={paciente.apellidos} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold text-bosque">{paciente.nombre_completo}</h1>
          <p className="text-sm text-secundario">
            {textoEdad(paciente.edad)} · DNI {paciente.dni}
            {archivado && (
              <span className="ml-2 rounded-pildora bg-crema px-2 py-0.5 text-xs text-tinta ring-1 ring-aji/60">
                Archivado
              </span>
            )}
          </p>
        </div>
        {!archivado && (
          <Button onClick={() => iniciar.mutate()} disabled={iniciar.isPending}>
            Iniciar consulta
          </Button>
        )}
      </header>

      {aviso && (
        <p role="status" className="mt-4 rounded-campo bg-crema px-3 py-2 text-sm text-tinta">
          {aviso}
        </p>
      )}
      {general && (
        <p role="alert" className="mt-4 rounded-campo bg-error/10 px-3 py-2 text-sm text-error">
          {general}
        </p>
      )}

      <form onSubmit={handleSubmit(guardar)} noValidate className="mt-5 flex flex-col gap-5">
        <CamposPaciente
          register={register}
          errors={errors}
          femenino={sexo === 'femenino'}
          deshabilitado={!editando}
        />

        <fieldset className="flex flex-col gap-3 rounded-tarjeta border border-linea bg-white p-5">
          <legend className="px-1 text-base font-semibold text-bosque">Etiquetas</legend>
          {editando ? (
            <Controller
              control={control}
              name="etiquetas"
              render={({ field }) => (
                <SelectorEtiquetas valor={field.value} onChange={field.onChange} />
              )}
            />
          ) : (
            <Fichas nombres={nombresEtiquetas} />
          )}
        </fieldset>

        {paciente.tutores.length > 0 && (
          <section
            aria-label="Tutores"
            className="rounded-tarjeta border border-linea bg-white p-5 text-sm"
          >
            <h2 className="mb-2 text-base font-semibold text-bosque">Tutor</h2>
            <ul className="flex flex-col gap-1">
              {paciente.tutores.map((t) => (
                <li key={t.id}>
                  <span className="font-medium">{t.nombres}</span> ({t.parentesco}) · DNI {t.dni}
                  {t.telefono ? ` · ${t.telefono}` : ''}
                  {t.correo ? ` · ${t.correo}` : ''}
                </li>
              ))}
            </ul>
          </section>
        )}

        {paciente.consentimiento_vigente && (
          <p className="text-sm text-secundario">
            Consentimiento dado por{' '}
            {paciente.consentimiento_vigente.otorgado_por === 'tutor' ? 'el tutor' : 'el paciente'}{' '}
            el {formatearFecha(paciente.consentimiento_vigente.fecha)}.
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-3">
          {editando ? (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  reset(deshacerPaciente(paciente))
                  setGeneral(null)
                  setEditando(false)
                }}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Guardando…' : 'Guardar cambios'}
              </Button>
            </>
          ) : (
            <Button type="button" variant="outline" onClick={() => setEditando(true)}>
              <Pencil aria-hidden /> Editar
            </Button>
          )}
        </div>
      </form>

      <CuentaAppPanel
        paciente={paciente}
        onCambio={() => void cliente.invalidateQueries({ queryKey: ['paciente', paciente.id] })}
      />

      <section
        aria-label="Archivo"
        className="mt-6 rounded-tarjeta border border-linea bg-white p-5"
      >
        <h2 className="text-base font-semibold text-bosque">
          {archivado ? 'Paciente archivado' : 'Archivar paciente'}
        </h2>
        <p className="mt-1 text-sm text-secundario">
          {archivado
            ? 'No aparece en tu lista de pacientes activos. Sus datos se conservan completos.'
            : 'Deja de aparecer en tu lista, pero no se borra nada: puedes restaurarlo cuando quieras.'}
        </p>
        <div className="mt-3 flex items-center gap-3">
          {archivado ? (
            <Button
              variant="outline"
              disabled={cambiarEstado.isPending}
              onClick={() => cambiarEstado.mutate('restaurar')}
            >
              <RotateCcw aria-hidden /> Restaurar paciente
            </Button>
          ) : confirmando ? (
            <>
              <span className="text-sm">¿Archivar a {paciente.nombres}?</span>
              <Button
                variant="destructive"
                disabled={cambiarEstado.isPending}
                onClick={() => cambiarEstado.mutate('archivar')}
              >
                Sí, archivar
              </Button>
              <Button variant="ghost" onClick={() => setConfirmando(false)}>
                No
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={() => setConfirmando(true)}>
              <Archive aria-hidden /> Archivar paciente
            </Button>
          )}
        </div>
      </section>
    </section>
  )
}

/**
 * Cuenta de la app: el paciente adulto o el tutor del menor ingresa con una contraseña
 * temporal que solo se muestra una vez, justo después de generarla.
 */
function CuentaAppPanel({ paciente, onCambio }: { paciente: Paciente; onCambio: () => void }) {
  const [correo, setCorreo] = useState('')
  const [tutorId, setTutorId] = useState('')
  const [resultado, setResultado] = useState<CuentaApp | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copiada, setCopiada] = useState(false)
  const titular = paciente.es_menor ? 'tutor' : 'paciente'
  const varios = paciente.es_menor && paciente.tutores.length > 1

  const generar = useMutation({
    mutationFn: () =>
      api.post<CuentaApp>(`pacientes/${paciente.id}/cuenta-app/`, {
        ...(correo.trim() ? { correo: correo.trim() } : {}),
        ...(tutorId ? { tutor: tutorId } : {}),
      }),
    onSuccess: (cuenta) => {
      setResultado(cuenta)
      setError(null)
      setCopiada(false)
      onCambio()
    },
    onError: (e) => {
      setResultado(null)
      setError(
        e instanceof ErrorApi && Object.keys(e.campos).length > 0
          ? Object.values(e.campos).flat().join(' ')
          : mensajeDe(e),
      )
    },
  })

  async function copiar(texto: string) {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiada(true)
    } catch {
      setCopiada(false)
    }
  }

  return (
    <section
      aria-label="Cuenta de la app"
      className="mt-6 rounded-tarjeta border border-linea bg-white p-5"
    >
      <h2 className="text-base font-semibold text-bosque">Cuenta de la app</h2>
      <p className="mt-1 text-sm text-secundario">
        {paciente.tiene_cuenta_app
          ? `Ya tiene una cuenta. Puedes reiniciar la contraseña del ${titular}.`
          : paciente.es_menor
            ? 'Como es menor de edad, ingresa su tutor.'
            : 'El paciente ingresa a la app con su correo.'}
      </p>

      {paciente.es_menor && paciente.tutores.length === 0 ? (
        <p className="mt-3 text-sm text-error">Este paciente aún no tiene tutor registrado.</p>
      ) : (
        <div className="mt-3 flex flex-col gap-3 sm:max-w-md">
          {varios && (
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Tutor
              <select
                value={tutorId}
                onChange={(e) => setTutorId(e.target.value)}
                className="h-10 rounded-campo border border-linea bg-white px-3 text-sm font-normal"
              >
                <option value="">Elige un tutor</option>
                {paciente.tutores.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nombres}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Campo
            etiqueta="Correo de la cuenta"
            type="email"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            ayuda="Déjalo vacío para usar el correo ya registrado."
          />
          <div>
            <Button
              variant="outline"
              disabled={generar.isPending || (varios && !tutorId)}
              onClick={() => generar.mutate()}
            >
              <KeyRound aria-hidden />{' '}
              {paciente.tiene_cuenta_app ? 'Reiniciar contraseña' : 'Generar cuenta'}
            </Button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm text-error">
          {error}
        </p>
      )}

      {resultado && (
        <div role="status" className="mt-4 rounded-campo border border-aji/70 bg-crema p-4 text-sm">
          <p className="font-medium text-bosque">
            Cuenta {resultado.accion === 'creada' ? 'creada' : 'reiniciada'} para {resultado.correo}
          </p>
          <p className="mt-2 text-secundario">Contraseña temporal (solo se muestra ahora):</p>
          <div className="mt-1 flex items-center gap-2">
            <code className="rounded-campo bg-white px-3 py-1.5 font-mono text-base tracking-wide">
              {resultado.contrasena_temporal}
            </code>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void copiar(resultado.contrasena_temporal)}
            >
              <Copy aria-hidden /> {copiada ? 'Copiada' : 'Copiar'}
            </Button>
          </div>
          <p className="mt-2 text-xs text-secundario">
            Entrégala en persona o por un medio seguro. Si se pierde, genera otra.
          </p>
          <Button className="mt-3" variant="ghost" size="sm" onClick={() => setResultado(null)}>
            Ya la copié
          </Button>
        </div>
      )}
    </section>
  )
}
