import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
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
          'min-h-24 rounded-campo border border-linea bg-white p-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-verde/30',
      },
    },
    onUpdate: ({ editor: e }) => cambiar({ contenido_html: e.isEmpty ? '' : e.getHTML() }),
  })
  const boton = 'rounded-campo border border-linea px-2 py-0.5 text-xs'
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-sm font-medium text-tinta">
        {titulo}
        <IndicadorGuardado estado={estado} />
      </div>
      <div className="flex gap-1">
        <button
          type="button"
          className={boton}
          aria-label="Negrita"
          onClick={() => editor?.chain().focus().toggleBold().run()}
        >
          N
        </button>
        <button
          type="button"
          className={boton}
          aria-label="Cursiva"
          onClick={() => editor?.chain().focus().toggleItalic().run()}
        >
          K
        </button>
        <button
          type="button"
          className={boton}
          aria-label="Lista"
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
export function NotaPermanente({ pacienteId }: { pacienteId: string }) {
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
export function NotaConsultaRica({ consultaId }: { consultaId: string }) {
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
