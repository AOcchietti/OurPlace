import { IconCards, IconChartPie, IconChess, IconChevronRight, IconCircles, IconSailboat } from '@tabler/icons-react'
import { Link } from 'react-router-dom'
import { Fila } from '../components/Fila'
import { Pantalla } from '../components/Pantalla'
import { useLista } from '../lib/datos'
import { useSesion } from '../lib/sesion'
import type { JuegoTurnos } from '../lib/tipos'

const juegos = [
  { ruta: 'ruleta', titulo: 'Ruleta de planes', detalle: 'Para cuando no sabemos qué hacer', Icono: IconChartPie, color: 'bg-rosa-claro text-rosa' },
  { ruta: 'memory', titulo: 'Memory', detalle: 'Encontrá los pares, en cuatro niveles', Icono: IconCards, color: 'bg-salvia-claro text-salvia' },
  { ruta: 'cuatro', titulo: '4 en raya', detalle: 'Cuatro seguidas y ganás', Icono: IconCircles, color: 'bg-rosa-claro text-rosa' },
  { ruta: 'flota', titulo: 'Hundir la flota', detalle: 'Tocado… ¡y hundido!', Icono: IconSailboat, color: 'bg-salvia-claro text-salvia' },
  { ruta: 'ajedrez', titulo: 'Ajedrez', detalle: 'Entre nosotros o contra la compu', Icono: IconChess, color: 'bg-rosa-claro text-rosa' },
]

export function Juegos() {
  const { rol } = useSesion()
  const partidas = useLista('partidas')
  // Muestra "Te toca" en los juegos donde la otra persona ya movió (o, en la flota, si te falta acomodar los barcos)
  const teToca = (j: string) => {
    const p = partidas.lista.find((q) => q.juego === (j as JuegoTurnos))
    if (!p || p.ganador) return false
    const e = p.estado as { fase?: string; flotas?: Record<string, unknown> } | null
    return e?.fase === 'colocando' ? !e.flotas?.[rol] : p.turno === rol
  }

  return (
    <Pantalla antetitulo="Para pasar el rato" titulo="Juegos">
      {juegos.map(({ ruta, titulo, detalle, Icono, color }) => (
        <Link key={ruta} to={`/juegos/${ruta}`}>
          <Fila
            icono={<Icono size={20} />}
            color={color}
            titulo={titulo}
            detalle={detalle}
            extra={
              teToca(ruta) ? (
                <span className="rounded-full bg-rosa px-2.5 py-1 text-xs text-white">Te toca</span>
              ) : (
                <IconChevronRight size={18} className="text-suave" aria-hidden />
              )
            }
          />
        </Link>
      ))}
    </Pantalla>
  )
}
