import { TituloVista, Vista } from '@/componentes/Vista'
import { Semaforo } from './Semaforo'

export default function Configuracion() {
  return (
    <Vista ancho="media">
      <TituloVista>Configuración</TituloVista>
      <Semaforo />
    </Vista>
  )
}
