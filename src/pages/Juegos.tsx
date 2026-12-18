import { IconAbc, IconArrowsSplit, IconCards, IconChartPie, IconChess, IconChevronRight, IconCircles, IconFlower, IconHeartQuestion, IconSailboat } from '@tabler/icons-react'
import { Link } from 'react-router-dom'
import { Fila } from '../components/Fila'
import { Pantalla } from '../components/Pantalla'
import { Podio } from '../components/Podio'
import { useLista } from '../lib/datos'
import { tarjeta } from '../lib/estilos'
import { contar } from '../lib/podio'
import { useSesion } from '../lib/sesion'
import { teToca } from '../juegos/pendiente'
import { usePerfiles } from '../lib/perfiles'

const juegos = [
  { ruta: 'conoces', titulo: '¿Cuánto me conocés?', detalle: 'A ver quién conoce más al otro', Icono: IconHeartQuestion, color: 'bg-rosa-claro text-rosa', nuevo: true },
  { ruta: 'preferis', titulo: '¿Qué preferís?', detalle: 'Elijan y vean en cuántas coinciden', Icono: IconArrowsSplit, color: 'bg-salvia-claro text-salvia', nuevo: true },
  { ruta: 'ahorcado', titulo: 'Ahorcado', detalle: 'Adiviná antes de que la flor se deshoje', Icono: IconFlower, color: 'bg-rosa-claro text-rosa', nuevo: true },
  { ruta: 'tutifruti', titulo: 'Tutifruti', detalle: 'Una letra, siete casilleros', Icono: IconAbc, color: 'bg-salvia-claro text-salvia' },
  { ruta: 'memory', titulo: 'Memory', detalle: 'Contra reloj o juntos en un celu', Icono: IconCards, color: 'bg-rosa-claro text-rosa' },
  { ruta: 'cuatro', titulo: '4 en raya', detalle: 'Cuatro seguidas y ganás', Icono: IconCircles, color: 'bg-salvia-claro text-salvia' },
  { ruta: 'flota', titulo: 'Hundir la flota', detalle: 'Tocado… ¡y hundido!', Icono: IconSailboat, color: 'bg-rosa-claro text-rosa' },
  { ruta: 'ajedrez', titulo: 'Ajedrez', detalle: 'Entre nosotros o contra la compu', Icono: IconChess, color: 'bg-salvia-claro text-salvia' },
  { ruta: 'ruleta', titulo: 'Ruleta de planes', detalle: 'Para cuando no sabemos qué hacer', Icono: IconChartPie, color: 'bg-rosa-claro text-rosa' },
]

export function Juegos() {
  const { rol } = useSesion()
  const partidas = useLista('partidas')
  const podio = useLista('podio')
  const perfiles = usePerfiles()
  const { total } = contar(podio.lista)
  // "Te toca" en los juegos donde la última partida espera algo de vos
  const pendiente = (j: string) => {
    const p = partidas.lista.find((q) => q.juego === j)
    return !!p && teToca(p, rol)
  }

  return (
    <Pantalla antetitulo="Para pasar el rato" titulo="Juegos">
      <Link to="/juegos/podio" className={`${tarjeta} flex flex-col gap-2`} aria-label="Ver el podio y las estadísticas">
        <div className="flex items-baseline justify-between">
          <span className="font-titulo text-lg">El podio</span>
          <span className="flex items-center text-xs text-suave">Estadísticas <IconChevronRight size={14} aria-hidden /></span>
        </div>
        {!podio.cargando && <Podio cuenta={total} perfiles={perfiles.lista} alto={90} />}
        {!podio.cargando && !podio.lista.length && <p className="text-center text-xs text-suave">Todavía no hay partidas terminadas. ¡A jugar!</p>}
      </Link>
      {juegos.map(({ ruta, titulo, detalle, Icono, color, ...j }) => (
        <Link key={ruta} to={`/juegos/${ruta}`}>
          <Fila
            icono={<Icono size={20} />}
            color={color}
            titulo={titulo}
            detalle={detalle}
            extra={
              pendiente(ruta) ? (
                <span className="rounded-full bg-rosa px-2.5 py-1 text-xs text-white">Te toca</span>
              ) : 'nuevo' in j ? (
                <span className="rounded-full bg-dorado/25 px-2.5 py-1 text-xs text-tinta">Nuevo</span>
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
