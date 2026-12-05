// Los juegos por turnos se cargan solo cuando se abren (el ajedrez pesa bastante)
import { ajedrez } from './ajedrez'
import { cuatro } from './cuatro'
import { flota } from './flota'
import { Mesa } from './Mesa'

export default function PaginaJuego({ cual }: { cual: 'cuatro' | 'flota' | 'ajedrez' }) {
  if (cual === 'cuatro') return <Mesa key="cuatro" def={cuatro} />
  if (cual === 'flota') return <Mesa key="flota" def={flota} />
  return <Mesa key="ajedrez" def={ajedrez} />
}
