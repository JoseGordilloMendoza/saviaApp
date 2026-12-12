import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { NotebookPen, X } from 'lucide-react'
import { api } from '@/api/cliente'
import { DialogoConflicto } from '@/guardado/DialogoConflicto'
import { IndicadorGuardado } from '@/guardado/IndicadorGuardado'
import { useGuardadoAutomatico } from '@/guardado/useGuardadoAutomatico'

interface Nota {
  contenido_html: string
  version: number | null
}
interface NotaLocal {
  contenido_html: string
  version: number
}

function Editor({
  clave,
  servidor,
  guardar,
  titulo,
}: {
  clave: string
  servidor: NotaLocal
  guardar: (n: NotaLocal) => Promise<NotaLocal>
  titulo: string
}) {
  const { valor, cambiar, estado, conflicto, resolverConflicto } = useGuardadoAutomatico<NotaLocal>(
    { clave, servidor, guardar },
  )
  const editor = useEditor({
    extensions: [StarterKit],
    content: valor.contenido_html,
    editorProps: {
      attributes: {
        'aria-label': titulo,
        class:
          'min-h-24 rounded-campo border border-linea bg-white p-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-verde/30 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5',
      },
    },
    onUpdate: ({ editor: e }) => cambiar({ contenido_html: e.isEmpty ? '' : e.getHTML() }),
  })
  const boton = 'rounded-campo border border-linea px-2 py-0.5 text-xs'
  // Así el cursor sigue en el texto al tocar un formato.
  const sinPerderElFoco = (e: MouseEvent) => e.preventDefault()
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-sm font-medium text-tinta">
        {titulo}
        <IndicadorGuardado estado={estado} />
      </div>
      <div className="flex gap-1">
        <button
          type="button"
          className={`${boton} font-bold`}
          aria-label="Negrita"
          onMouseDown={sinPerderElFoco}
          onClick={() => editor?.chain().focus().toggleBold().run()}
        >
          N
        </button>
        <button
          type="button"
          className={`${boton} italic`}
          aria-label="Cursiva"
          onMouseDown={sinPerderElFoco}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
        >
          K
        </button>
        <button
          type="button"
          className={boton}
          aria-label="Lista"
          onMouseDown={sinPerderElFoco}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
        >
          • Lista
        </button>
      </div>
      <EditorContent editor={editor} />
      {conflicto && <DialogoConflicto conflicto={conflicto} alElegir={resolverConflicto} />}
    </div>
  )
}

/** Nota permanente del paciente (`PUT pacientes/{id}/nota-permanente/`). */
function NotaPermanente({ pacienteId }: { pacienteId: string }) {
  const q = useQuery({
    queryKey: ['nota-permanente', pacienteId],
    queryFn: () => api.get<Nota>(`pacientes/${pacienteId}/nota-permanente/`),
    refetchOnWindowFocus: false,
  })
  if (!q.data) return <p className="text-sm text-secundario">Cargando nota…</p>
  return (
    <Editor
      clave={`paciente:${pacienteId}:nota`}
      titulo="Nota permanente del paciente"
      servidor={{ contenido_html: q.data.contenido_html, version: q.data.version ?? 0 }}
      guardar={(n) =>
        api
          .put<Nota>(`pacientes/${pacienteId}/nota-permanente/`, {
            contenido_html: n.contenido_html,
            ...(n.version ? { version: n.version } : {}),
          })
          .then((r) => ({ contenido_html: r.contenido_html, version: r.version ?? 0 }))
      }
    />
  )
}

/** Nota de la consulta abierta (`PATCH consultas/{id}/nota/`). */
function NotaConsultaRica({ consultaId }: { consultaId: string }) {
  const q = useQuery({
    queryKey: ['nota-consulta', consultaId],
    queryFn: () =>
      api.get<{ contenido_html: string; version: number }>(`consultas/${consultaId}/nota/`),
    refetchOnWindowFocus: false,
  })
  if (!q.data) return <p className="text-sm text-secundario">Cargando nota…</p>
  return (
    <Editor
      clave={`consulta:${consultaId}:nota`}
      titulo="Nota de esta consulta"
      servidor={{ contenido_html: q.data.contenido_html, version: q.data.version }}
      guardar={(n) => api.patch<NotaLocal>(`consultas/${consultaId}/nota/`, n)}
    />
  )
}

const ENFOCABLES = 'button:not(:disabled), [contenteditable="true"], input'

/**
 * Las dos notas en la columna y, desde el ícono, en una ventana grande sobre la pantalla (FR-014).
 * Son los mismos editores en los dos tamaños: con una segunda copia habría dos guardados
 * automáticos compitiendo por la misma nota.
 */
export function NotasDeConsulta({
  pacienteId,
  consultaId,
}: {
  pacienteId: string
  consultaId: string
}) {
  const [ampliado, setAmpliado] = useState(false)
  const ventana = useRef<HTMLDivElement>(null)
  const abrir = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (ampliado) ventana.current?.querySelector<HTMLElement>('[contenteditable="true"]')?.focus()
  }, [ampliado])

  const cerrar = () => {
    setAmpliado(false)
    abrir.current?.focus()
  }
  // Esc cierra, y el tabulador no se escapa de la ventana hacia la pantalla de atrás.
  const teclas = (e: KeyboardEvent) => {
    if (!ampliado) return
    // El editor se queda con Esc para sus selecciones: aquí cierra igual.
    if (e.key === 'Escape') return cerrar()
    // Dentro de una lista, el editor usa el tabulador para sangrar.
    if (e.key !== 'Tab' || e.defaultPrevented || !ventana.current) return
    const campos = Array.from(ventana.current.querySelectorAll<HTMLElement>(ENFOCABLES))
    const [desde, hasta] = e.shiftKey ? [campos[0], campos.at(-1)] : [campos.at(-1), campos[0]]
    if (document.activeElement !== desde) return
    e.preventDefault()
    hasta?.focus()
  }

  return (
    <>
      <button
        ref={abrir}
        type="button"
        aria-haspopup="dialog"
        className="flex items-center justify-center gap-2 rounded-pildora bg-aji px-4 py-2 text-sm font-semibold text-bosque outline-none hover:brightness-95 focus-visible:ring-2 focus-visible:ring-bosque"
        onClick={() => setAmpliado(true)}
      >
        <NotebookPen className="size-5" aria-hidden />
        Notas en grande
      </button>
      {ampliado && <div aria-hidden className="fixed inset-0 z-50 bg-black/45" onClick={cerrar} />}
      <div
        ref={ventana}
        onKeyDown={teclas}
        {...(ampliado && { role: 'dialog', 'aria-modal': true, 'aria-label': 'Notas' })}
        className={
          ampliado
            ? 'fixed inset-4 z-50 m-auto flex h-fit max-h-[calc(100svh-2rem)] max-w-5xl flex-col gap-4 overflow-y-auto rounded-tarjeta bg-white p-6 shadow-2xl [&_.tiptap]:min-h-[50svh] [&_.tiptap]:p-4 [&_.tiptap]:text-base'
            : 'flex flex-col gap-4'
        }
      >
        {ampliado && (
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-xl font-semibold text-bosque">Notas</h2>
            <button
              type="button"
              aria-label="Cerrar notas"
              className="rounded-campo p-2 text-secundario outline-none hover:bg-crema focus-visible:ring-2 focus-visible:ring-verde"
              onClick={cerrar}
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
        )}
        <div className={ampliado ? 'grid gap-6 md:grid-cols-2' : 'flex flex-col gap-4'}>
          <NotaPermanente pacienteId={pacienteId} />
          <NotaConsultaRica consultaId={consultaId} />
        </div>
      </div>
    </>
  )
}

/** Búsqueda de texto en las notas del paciente (sin acentos ni mayúsculas). */
export function BuscadorNotas({ pacienteId }: { pacienteId: string }) {
  const [texto, setTexto] = useState('')
  const [q, setQ] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setQ(texto.trim()), 400)
    return () => clearTimeout(t)
  }, [texto])
  const r = useQuery({
    queryKey: ['notas-buscar', pacienteId, q],
    enabled: q.length > 1,
    queryFn: () =>
      api.get<{ id: string; contenido_html: string }[]>('notas/', {
        consulta: { paciente: pacienteId, q },
      }),
  })
  return (
    <div className="flex flex-col gap-1.5 text-sm">
      <label htmlFor="buscar-notas" className="font-medium text-tinta">
        Buscar en las notas
      </label>
      <input
        id="buscar-notas"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        className="h-9 rounded-campo border border-linea px-2"
      />
      {r.data && (
        <ul className="flex flex-col gap-1 text-xs text-secundario">
          {r.data.length === 0 && <li>Sin coincidencias.</li>}
          {r.data.map((n) => (
            <li key={n.id} className="line-clamp-2">
              {n.contenido_html.replace(/<[^>]+>/g, ' ')}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
