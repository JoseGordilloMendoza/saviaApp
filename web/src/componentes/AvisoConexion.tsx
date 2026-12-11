import { useEffect, useState } from 'react'
import { alCambiarConexion } from '@/api/cliente'

/** «Conectando con el servidor…» cuando la API tarda más de 3 s (Render Free se suspende). */
export function AvisoConexion() {
  const [conectando, setConectando] = useState(false)
  useEffect(() => alCambiarConexion(setConectando), [])
  if (!conectando) return null
  return (
    <div
      role="status"
      className="fixed inset-x-0 top-0 z-[60] bg-aji px-4 py-2 text-center text-sm font-medium text-bosque"
    >
      Conectando con el servidor… la primera vez puede tardar hasta un minuto.
    </div>
  )
}
