import { IconCards, IconChartPie, IconChess, IconChevronRight, IconLock } from '@tabler/icons-react'
import { Link } from 'react-router-dom'
import { Fila } from '../components/Fila'
import { Pantalla } from '../components/Pantalla'

const flecha = <IconChevronRight size={18} className="text-suave" aria-hidden />

export function Juegos() {
  return (
    <Pantalla antetitulo="Para pasar el rato" titulo="Juegos">
      <Link to="/juegos/ruleta">
        <Fila icono={<IconChartPie size={20} />} color="bg-rosa-claro text-rosa" titulo="Ruleta de planes" detalle="Para cuando no sabemos qué hacer" extra={flecha} />
      </Link>
      <Link to="/juegos/memory">
        <Fila icono={<IconCards size={20} />} color="bg-salvia-claro text-salvia" titulo="Memory" detalle="Encuentra las parejas de fotos" extra={flecha} />
      </Link>
      <Fila icono={<IconChess size={20} />} color="bg-rosa-claro/60 text-suave" titulo="Ajedrez" detalle="Se abrirá más adelante" extra={<IconLock size={18} className="text-suave" aria-label="Bloqueado" />} />
    </Pantalla>
  )
}
