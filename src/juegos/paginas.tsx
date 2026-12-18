// Los juegos se cargan solo cuando se abren (el ajedrez pesa bastante)
import { ahorcado } from './ahorcado'
import { ajedrez } from './ajedrez'
import { conoces } from './conoces'
import { cuatro } from './cuatro'
import { flota } from './flota'
import { memory } from './memory'
import { Mesa } from './Mesa'
import { preferis } from './preferis'
import { tutifruti } from './tutifruti'

export type CualJuego = 'cuatro' | 'flota' | 'ajedrez' | 'memory' | 'tutifruti' | 'ahorcado' | 'preferis' | 'conoces'

export default function PaginaJuego({ cual }: { cual: CualJuego }) {
  if (cual === 'cuatro') return <Mesa key="cuatro" def={cuatro} />
  if (cual === 'flota') return <Mesa key="flota" def={flota} />
  if (cual === 'memory') return <Mesa key="memory" def={memory} />
  if (cual === 'tutifruti') return <Mesa key="tutifruti" def={tutifruti} />
  if (cual === 'ahorcado') return <Mesa key="ahorcado" def={ahorcado} />
  if (cual === 'preferis') return <Mesa key="preferis" def={preferis} />
  if (cual === 'conoces') return <Mesa key="conoces" def={conoces} />
  return <Mesa key="ajedrez" def={ajedrez} />
}
