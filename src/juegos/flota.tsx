import { IconArrowsShuffle, IconTrash } from '@tabler/icons-react'
import { sonar } from '../lib/sonidos'
import { useEffect, useState } from 'react'
import { boton, botonSuave } from '../lib/estilos'
import type { Rol } from '../lib/tipos'
import { casillas, entra, flotaAlAzar, hundido, lado, partidaNueva, TAMANOS, disparar, tiroCompu, unirFlota, type EstadoFlota, type Tiro } from './flotaReglas'
import { otro, type DefJuego, type PropsTablero } from './tipos'

export type { EstadoFlota } from './flotaReglas'

type Celda = { clase: string; marca?: string; alTocar?: () => void; etiqueta: string }

function Grilla({ n, chica, celda }: { n: number; chica?: boolean; celda: (i: number) => Celda }) {
  return (
    <div data-sin-toque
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

// Acomodar los barcos a mano: elegís uno, elegís si va acostado o parado y tocás dónde empieza.
// Un barco ya puesto se elige tocándolo; tocándolo otra vez se gira, y tocando otra casilla se mueve.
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
  const esHorizontal = (b: number[]) => b.length < 2 || b[1] - b[0] === 1

  // Pone el barco k empezando en "inicio" (si ya estaba puesto, lo mueve). Devuelve si se pudo.
  function poner(k: number, inicio: number, h: boolean, lista = barcos) {
    const celdas = casillas(inicio, TAMANOS[k], h)
    if (!celdas) {
      setProblema(h ? 'Ahí no entra: se sale por la derecha.' : 'Ahí no entra: se sale por abajo.')
      return false
    }
    if (!entra(celdas, lista.filter((b, j): b is number[] => !!b && j !== k))) {
      setProblema('Ahí se pisa con otro barco.')
      return false
    }
    const nuevos = lista.map((x, j) => (j === k ? celdas : x))
    setBarcos(nuevos)
    // Si era uno nuevo, pasa al siguiente que falte
    if (!lista[k]) setElegido(siguiente(nuevos))
    return true
  }

  function tocar(i: number) {
    setProblema('')
    const tocado = barcos.findIndex((b) => b?.includes(i))
    if (tocado >= 0) {
      const b = barcos[tocado]!
      if (tocado !== elegido) {
        setElegido(tocado)
        setHorizontal(esHorizontal(b))
        return
      }
      // Tocar el barco elegido lo gira sobre su primera casilla
      if (poner(tocado, b[0], !esHorizontal(b))) setHorizontal(!esHorizontal(b))
      return
    }
    if (elegido === null) return setProblema('Están todos. Tocá un barco para moverlo o girarlo.')
    poner(elegido, i, horizontal)
  }

  function orientar(h: boolean) {
    setProblema('')
    setHorizontal(h)
    const b = elegido !== null ? barcos[elegido] : null
    if (b && esHorizontal(b) !== h && !poner(elegido!, b[0], h)) setHorizontal(!h)
  }

  const nombreElegido = elegido !== null ? nombresBarcos[TAMANOS[elegido]].toLowerCase() : ''
  const ayuda = elegido === null
    ? 'Todo en su lugar. Tocá un barco si lo querés mover o girar.'
    : barcos[elegido]
      ? `Elegiste el ${nombreElegido}: tocá otra casilla para moverlo o tocalo de nuevo para girarlo.`
      : `Tocá la casilla donde empieza el ${nombreElegido} (de ${TAMANOS[elegido]}).`

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Barcos">
        {TAMANOS.map((t, k) => (
          <button key={k} type="button" role="radio" aria-checked={elegido === k} onClick={() => { setElegido(k); setProblema(''); if (barcos[k]) setHorizontal(esHorizontal(barcos[k]!)) }}
            aria-label={`${nombresBarcos[t]} de ${t}${barcos[k] ? ', ya ubicado' : ''}`}
            className={`flex items-center gap-1 rounded-full border px-2 py-1.5 ${elegido === k ? 'border-rosa bg-rosa-claro' : 'border-borde bg-white'} ${barcos[k] && elegido !== k ? 'opacity-50' : ''}`}>
            {Array.from({ length: t }, (_, j) => <span key={j} className={`size-2.5 rounded-[2px] ${barcos[k] ? 'bg-suave' : 'bg-salvia'}`} />)}
          </button>
        ))}
      </div>
      <div role="radiogroup" aria-label="Orientación" className="flex rounded-full bg-rosa-claro/70 p-1">
        {[true, false].map((h) => (
          <button key={String(h)} type="button" role="radio" aria-checked={horizontal === h} onClick={() => orientar(h)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-sm transition-colors ${horizontal === h ? 'bg-white text-rosa shadow-sm' : 'text-suave'}`}>
            <span aria-hidden className="text-base leading-none">{h ? '↔' : '↕'}</span> {h ? 'Acostado' : 'Parado'}
          </button>
        ))}
      </div>
      <p className="text-sm text-suave" aria-live="polite">{ayuda}</p>
      <Grilla
        n={10}
        celda={(i) => {
          const k = barcos.findIndex((b) => b?.includes(i))
          return k >= 0
            ? { clase: k === elegido ? 'bg-rosa' : 'bg-salvia', alTocar: () => tocar(i), etiqueta: `${nombreCelda(i, 10)}, ${nombresBarcos[TAMANOS[k]]}` }
            : { clase: 'bg-white active:bg-rosa-claro', alTocar: () => tocar(i), etiqueta: `${nombreCelda(i, 10)}, agua` }
        }}
      />
      {problema && <p role="alert" className="text-sm text-rosa">{problema}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={`${botonSuave} flex items-center gap-1`} onClick={() => { setProblema(''); setBarcos(flotaAlAzar()); setElegido(null) }}>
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
  // Suena cada tiro nuevo (el propio y el del otro)
  const ult = estado.ultimo
  const claveTiro = ult ? `${ult.quien}-${ult.celda}-${estado.tiros[ult.quien].length}` : ''
  useEffect(() => {
    if (ult) sonar(ult.resultado)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveTiro])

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
