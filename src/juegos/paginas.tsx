// Los juegos se cargan solo cuando se abren (el ajedrez pesa bastante)
import { ajedrez } from './ajedrez'
import { cuatro } from './cuatro'
import { flota } from './flota'
import { memory } from './memory'
import { Mesa } from './Mesa'
import { tutifruti } from './tutifruti'

export type CualJuego = 'cuatro' | 'flota' | 'ajedrez' | 'memory' | 'tutifruti'

export default function PaginaJuego({ cual }: { cual: CualJuego }) {
  if (cual === 'cuatro') return <Mesa key="cuatro" def={cuatro} />
  if (cual === 'flota') return <Mesa key="flota" def={flota} />
  if (cual === 'memory') return <Mesa key="memory" def={memory} />
  if (cual === 'tutifruti') return <Mesa key="tutifruti" def={tutifruti} />
  return <Mesa key="ajedrez" def={ajedrez} />
}
