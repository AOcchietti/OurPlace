import { IconArrowsShuffle, IconRotateClockwise, IconTrash } from '@tabler/icons-react'
import { useState } from 'react'
import { boton, botonSuave } from '../lib/estilos'
import type { Rol } from '../lib/tipos'
import { casillas, entra, flotaAlAzar, hundido, lado, partidaNueva, TAMANOS, disparar, tiroCompu, unirFlota, type EstadoFlota, type Tiro } from './flotaReglas'
import { otro, type DefJuego, type PropsTablero } from './tipos'

export type { EstadoFlota } from './flotaReglas'

type Celda = { clase: string; marca?: string; alTocar?: () => void; etiqueta: string }

function Grilla({ n, chica, celda }: { n: number; chica?: boolean; celda: (i: number) => Celda }) {
  return (
    <div
      className={`grid gap-px rounded-xl bg-salvia-claro p-1 ${chica ? 'mx-auto w-48' : ''}`}
      style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: n * n }, (_, i) => {
        const { clase, marca, alTocar, etiqueta } = celda(i)
        const Tag = alTocar ? 'button' : 'span'
        return (
          <Tag key={i} {...(alTocar ? { type: 'button' as const, onClick: alTocar } : {})} aria-label={etiqueta}
            className={`flex aspect-square items-center justify-center rounded-[3px] leading-none ${chica ? 'text-[8px]' : 'text-xs'} ${clase}`}>
            {marca}
          </Tag>
        )
      })}
    </div>
  )
}

const nombreCelda = (i: number, n: number) => `${String.fromCharCode(65 + Math.floor(i / n))}${(i % n) + 1}`
const nombresBarcos: Record<number, string> = { 5: 'Portaaviones', 4: 'Acorazado', 3: 'Crucero', 2: 'Lancha' }

// Acomodar los barcos a mano: elegís uno, tocás dónde empieza, y "Girar" lo pone parado o acostado
function Colocar({ alListo }: { alListo: (barcos: number[][]) => void }) {
  const [barcos, setBarcos] = useState<(number[] | null)[]>(() => TAMANOS.map(() => null))
  const [elegido, setElegido] = useState<number | null>(0)
  const [horizontal, setHorizontal] = useState(true)
  const [problema, setProblema] = useState('')
  const puestos = barcos.filter((b): b is number[] => !!b)
  const completo = puestos.length === TAMANOS.length
  const siguiente = (lista: (number[] | null)[]) => {
    const i = lista.findIndex((b) => !b)
    return i < 0 ? null : i
  }

  function tocar(i: number) {
    setProblema('')
    const tocado = barcos.findIndex((b) => b?.includes(i))
    if (tocado >= 0) {
      // Levantar un barco para moverlo o girarlo
      const b = barcos[tocado]!
      setHorizontal(b.length < 2 || b[1] - b[0] === 1)
      setBarcos(barcos.map((x, k) => (k === tocado ? null : x)))
      setElegido(tocado)
      return
    }
    if (elegido === null) return setProblema('Ya están todos. Tocá un barco si lo querés mover.')
    const celdas = casillas(i, TAMANOS[elegido], horizontal)
    if (!celdas) return setProblema(horizontal ? 'No entra: se sale por la derecha.' : 'No entra: se sale por abajo.')
    if (!entra(celdas, puestos)) return setProblema('Tiene que quedar agua entre barcos: no se pueden tocar.')
    const nuevos = barcos.map((x, k) => (k === elegido ? celdas : x))
    setBarcos(nuevos)
    setElegido(siguiente(nuevos))
  }

  function alAzar() {
    setProblema('')
    setBarcos(flotaAlAzar())
    setElegido(null)
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-suave">
        Elegí un barco, girálo si querés y tocá la casilla donde empieza. Para moverlo, tocalo en el tablero.
      </p>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Barcos">
        {TAMANOS.map((t, k) => (
          <button key={k} type="button" role="radio" aria-checked={elegido === k} onClick={() => { setElegido(barcos[k] ? elegido : k); setProblema('') }}
            disabled={!!barcos[k]} aria-label={`${nombresBarcos[t]} de ${t}${barcos[k] ? ', ya ubicado' : ''}`}
            className={`flex items-center gap-1 rounded-full border px-2 py-1.5 ${elegido === k ? 'border-rosa bg-rosa-claro' : 'border-borde bg-white'} disabled:opacity-40`}>
            {Array.from({ length: t }, (_, j) => <span key={j} className={`size-2.5 rounded-[2px] ${barcos[k] ? 'bg-suave' : 'bg-salvia'}`} />)}
          </button>
        ))}
      </div>
      <Grilla
        n={10}
        celda={(i) => {
          const k = barcos.findIndex((b) => b?.includes(i))
          return k >= 0
            ? { clase: 'bg-salvia active:bg-rosa', alTocar: () => tocar(i), etiqueta: `${nombreCelda(i, 10)}, ${nombresBarcos[TAMANOS[k]]}` }
            : { clase: 'bg-white active:bg-rosa-claro', alTocar: () => tocar(i), etiqueta: `${nombreCelda(i, 10)}, agua` }
        }}
      />
      {problema && <p role="alert" className="text-sm text-rosa">{problema}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={`${botonSuave} flex items-center gap-1`} onClick={() => setHorizontal((h) => !h)} disabled={elegido === null}>
          <IconRotateClockwise size={16} aria-hidden /> {horizontal ? 'Acostado' : 'Parado'}
        </button>
        <button type="button" className={`${botonSuave} flex items-center gap-1`} onClick={alAzar}>
          <IconArrowsShuffle size={16} aria-hidden /> Al azar
        </button>
        <button type="button" className={`${botonSuave} flex items-center gap-1`} onClick={() => { setBarcos(TAMANOS.map(() => null)); setElegido(0); setProblema('') }}>
          <IconTrash size={16} aria-hidden /> Limpiar
        </button>
      </div>
      <button type="button" className={boton} disabled={!completo} onClick={() => alListo(puestos)}>
        {completo ? '¡Listo!' : `Faltan ${TAMANOS.length - puestos.length} barcos`}
      </button>
    </div>
  )
}

const mensajes: Record<Tiro, string> = { agua: 'Agua', tocado: '¡Tocado!', hundido: '¡Hundido!' }

function Tablero({ estado, yo, ganador, puedoJugar, nombre, jugar, listo }: PropsTablero<EstadoFlota>) {
  const n = lado(estado)
  const rival = otro(yo)
  const mia = estado.flotas[yo]
  const suya = estado.flotas[rival]

  if (!mia && n !== 10) return <p className="rounded-2xl bg-white p-4 text-sm text-suave">Esta partida quedó de una versión anterior. Abandonala y empiecen una nueva.</p>
  if (!mia) return <Colocar alListo={listo} />
  if (!suya)
    return (
      <div className="flex flex-col gap-3">
        <p className="rounded-2xl bg-white p-4 text-sm text-suave">
          Tu flota está lista. {nombre(rival)} todavía está acomodando la suya: arranca apenas termine.
        </p>
        <Grilla n={n} chica celda={(i) => (mia.some((b) => b.includes(i)) ? { clase: 'bg-salvia', etiqueta: 'Tu barco' } : { clase: 'bg-white', etiqueta: 'Agua' })} />
      </div>
    )

  const misTiros = estado.tiros[yo]
  const susTiros = estado.tiros[rival]
  const hundidosSuyos = suya.filter((b) => hundido(b, misTiros)).length
  const hundidosMios = mia.filter((b) => hundido(b, susTiros)).length
  const u = estado.ultimo
  const aviso = u && (u.quien === yo ? mensajes[u.resultado] : u.resultado === 'agua' ? `${nombre(rival)} tiró al agua` : `${nombre(rival)}: ${mensajes[u.resultado].toLowerCase()}`)

  return (
    <div className="flex flex-col gap-3">
      {aviso && <p key={JSON.stringify(u)} className="pop text-center font-titulo text-lg text-rosa">{aviso}</p>}
      <div className="flex justify-between text-xs text-suave">
        <span>Flota de {nombre(rival)}</span>
        <span>Hundidos: {hundidosSuyos} de {suya.length}</span>
      </div>
      <Grilla
        n={n}
        celda={(i) => {
          // Al terminar se ven los barcos que quedaron escondidos
          if (!misTiros.includes(i) && ganador && suya.some((b) => b.includes(i))) return { clase: 'bg-salvia/40', etiqueta: 'Barco sin encontrar' }
          if (!misTiros.includes(i))
            return puedoJugar
              ? { clase: 'bg-white active:bg-rosa-claro', alTocar: () => jugar(disparar(estado, yo, i)), etiqueta: `Disparar a ${nombreCelda(i, n)}` }
              : { clase: 'bg-white', etiqueta: 'Sin disparar' }
          const barco = suya.find((b) => b.includes(i))
          if (!barco) return { clase: 'bg-salvia-claro text-salvia', marca: '•', etiqueta: 'Agua' }
          return hundido(barco, misTiros)
            ? { clase: 'bg-tinta text-white', marca: '✕', etiqueta: 'Hundido' }
            : { clase: `bg-rosa text-white ${u?.celda === i && u.quien === yo ? 'pop' : ''}`, marca: '✕', etiqueta: 'Tocado' }
        }}
      />
      <div className="flex justify-between text-xs text-suave">
        <span>Tu flota</span>
        <span>Te hundieron: {hundidosMios} de {mia.length}</span>
      </div>
      <Grilla
        n={n}
        chica
        celda={(i) => {
          const barco = mia.some((b) => b.includes(i))
          const tocada = susTiros.includes(i)
          return barco
            ? { clase: tocada ? 'bg-rosa text-white' : 'bg-salvia', marca: tocada ? '✕' : undefined, etiqueta: tocada ? 'Tu barco, tocado' : 'Tu barco' }
            : { clase: tocada ? 'bg-salvia-claro text-salvia' : 'bg-white', marca: tocada ? '•' : undefined, etiqueta: tocada ? 'Agua' : 'Libre' }
        }}
      />
    </div>
  )
}

export const flota: DefJuego<EstadoFlota> = {
  juego: 'flota',
  nombre: 'Hundir la flota',
  lema: 'Tocado… ¡y hundido!',
  modos: ['compu'],
  inicial: (yo: Rol, modo) => ({ estado: partidaNueva(modo === 'compu'), turno: modo === 'compu' ? 'autor' : otro(yo) }),
  compu: tiroCompu,
  unir: unirFlota,
  texto: (estado, yo, _modo, nombre) => {
    if (estado.fase !== 'colocando') return undefined
    if (!estado.flotas[yo]) return 'Acomodá tu flota'
    return `Esperando a ${nombre(otro(yo))}`
  },
  Tablero,
}
