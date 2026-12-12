import { IconClock } from '@tabler/icons-react'
import { Chess, type Square } from 'chess.js'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Chessboard } from 'react-chessboard'
import { boton } from '../lib/estilos'
import { sonar } from '../lib/sonidos'
import type { Rol } from '../lib/tipos'
import { jugadaDeLaCompu, NIVELES, precalentar } from './motor'
import { otro, type DefJuego, type Jugada, type PropsPreparar, type PropsTablero } from './tipos'

type Color = 'w' | 'b'
// Tiempo que le queda a cada color (en milisegundos). "desde" es cuándo empezó a correr el reloj del que mueve:
// queda en null hasta la primera jugada de las blancas, así nadie pierde tiempo esperando que el otro entre.
export type Reloj = { base: number; w: number; b: number; desde: number | null }
export type EstadoAjedrez = { fen: string; blancas: Rol; ultima?: [string, string]; reloj?: Reloj; nivel?: number; fin?: 'tiempo' }

const contrario = (c: Color): Color => (c === 'w' ? 'b' : 'w')

// Aplica una jugada ya hecha en "copia" y calcula de quién es el turno o si terminó
function despues(estado: EstadoAjedrez, copia: Chess, de: string, a: string, mueve: Rol): Jugada<EstadoAjedrez> {
  let reloj = estado.reloj
  if (reloj) {
    const c = contrario(copia.turn()) // el que acaba de mover
    const gastado = reloj.desde ? Date.now() - reloj.desde : 0
    reloj = { ...reloj, [c]: Math.max(0, reloj[c] - gastado), desde: Date.now() }
  }
  const ganador = copia.isCheckmate() ? mueve : copia.isDraw() ? 'empate' : undefined
  const rolDe = (c: Color) => (c === 'w' ? estado.blancas : otro(estado.blancas))
  return { estado: { ...estado, fen: copia.fen(), ultima: [de, a], reloj }, turno: ganador ? mueve : rolDe(copia.turn()), ganador }
}

async function compu(estado: EstadoAjedrez): Promise<Jugada<EstadoAjedrez>> {
  const uci = await jugadaDeLaCompu(estado.fen, estado.nivel ?? 2)
  const copia = new Chess(estado.fen)
  const de = uci.slice(0, 2)
  const a = uci.slice(2, 4)
  copia.move({ from: de, to: a, promotion: uci[4] || 'q' })
  return despues(estado, copia, de, a, 'pareja')
}

const minutos = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function Reloj({ nombre, ms, activo }: { nombre: string; ms: number; activo: boolean }) {
  const poco = ms < 30000
  return (
    <div className={`flex items-center justify-between rounded-xl px-3 py-1.5 text-sm transition-colors ${activo ? (poco ? 'bg-rosa text-white' : 'bg-tinta text-white') : 'bg-white text-suave'}`}>
      <span className="truncate">{nombre}</span>
      <span className="flex items-center gap-1 font-mono text-base tabular-nums" aria-label={`Le quedan ${minutos(ms)}`}>
        {activo && <IconClock size={15} aria-hidden />} {minutos(ms)}
      </span>
    </div>
  )
}

function Tablero({ estado, turno, ganador, yo, puedoJugar, modo, nombre, jugar, terminar }: PropsTablero<EstadoAjedrez>) {
  const partida = useMemo(() => new Chess(estado.fen), [estado.fen])
  // Sonido de cada jugada: madera, captura o jaque
  const piezas = estado.fen.split(' ')[0].replace(/[^a-zA-Z]/g, '').length
  const antes = useRef<{ fen: string; piezas: number } | null>(null)
  useEffect(() => {
    const previo = antes.current
    antes.current = { fen: estado.fen, piezas }
    if (!previo || previo.fen === estado.fen || !estado.ultima) return
    sonar(partida.inCheck() ? 'jaque' : piezas < previo.piezas ? 'captura' : 'movimiento')
  }, [estado.fen, estado.ultima, piezas, partida])
  const [elegida, setElegida] = useState<string | null>(null)
  const colorDe = (r: Rol): Color => (r === estado.blancas ? 'w' : 'b')
  const rolDe = (c: Color) => (c === 'w' ? estado.blancas : otro(estado.blancas))
  const puedoMover = puedoJugar && partida.turn() === colorDe(yo)
  const destinos = elegida ? partida.moves({ square: elegida as Square, verbose: true }) : []
  const abajo: Color = modo === 'mismo' ? 'w' : colorDe(yo)

  // ---- reloj ----
  const reloj = estado.reloj
  const corriendo = !!reloj && !!reloj.desde && !ganador
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => {
    if (!corriendo) return
    const t = setInterval(() => setAhora(Date.now()), 250)
    return () => clearInterval(t)
  }, [corriendo])
  const queda = (c: Color) => (!reloj ? 0 : corriendo && c === partida.turn() ? reloj[c] - (ahora - reloj.desde!) : reloj[c])
  const avisado = useRef(false)
  useEffect(() => {
    if (!ganador) avisado.current = false
  }, [ganador])
  useEffect(() => {
    if (!corriendo || avisado.current) return
    const c = partida.turn()
    if (queda(c) > 0) return
    // Se le acabó el tiempo al que tenía que mover: gana el otro
    avisado.current = true
    terminar(rolDe(contrario(c)), { ...estado, reloj: { ...reloj!, [c]: 0, desde: null }, fin: 'tiempo' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ahora, corriendo])

  function mover(de: string, a: string) {
    const copia = new Chess(estado.fen)
    try {
      copia.move({ from: de, to: a, promotion: 'q' })
    } catch {
      return false
    }
    setElegida(null)
    jugar(despues(estado, copia, de, a, turno))
    return true
  }

  const estilos: Record<string, CSSProperties> = {}
  if (estado.ultima) for (const c of estado.ultima) estilos[c] = { background: 'rgba(217, 164, 65, 0.4)' }
  if (partida.inCheck())
    for (const fila of partida.board())
      for (const p of fila)
        if (p?.type === 'k' && p.color === partida.turn()) estilos[p.square] = { background: 'radial-gradient(circle, rgba(184, 50, 62, 0.75) 0%, rgba(184, 50, 62, 0.15) 75%)' }
  if (elegida) estilos[elegida] = { background: 'rgba(168, 70, 95, 0.45)' }
  for (const m of destinos)
    estilos[m.to] = {
      ...estilos[m.to],
      background: m.captured
        ? 'radial-gradient(circle, transparent 58%, rgba(168, 70, 95, 0.55) 60%)'
        : 'radial-gradient(circle, rgba(168, 70, 95, 0.55) 22%, transparent 24%)',
    }

  const aviso = estado.fin === 'tiempo' ? '⏰ Se acabó el tiempo'
    : ganador ? (partida.isCheckmate() ? 'Jaque mate' : ganador === 'empate' ? 'Tablas' : '')
    : partida.inCheck() ? '¡Jaque!' : ''
  const nombreDe = (c: Color) => {
    const r = rolDe(c)
    return modo === 'compu' && r === 'pareja' && estado.nivel ? `La compu · ${NIVELES[estado.nivel - 1]?.nombre ?? ''}` : nombre(r)
  }
  const relojDe = (c: Color) => reloj && <Reloj nombre={nombreDe(c)} ms={queda(c)} activo={!ganador && partida.turn() === c} />

  return (
    <div className="flex flex-col gap-2">
      {!reloj && (
        <p className="text-center text-xs text-suave">
          Blancas: {nombreDe('w')} · Negras: {nombreDe('b')}
        </p>
      )}
      {relojDe(contrario(abajo))}
      <div className="overflow-hidden rounded-xl">
        <Chessboard
          options={{
            id: 'ajedrez',
            position: estado.fen,
            boardOrientation: abajo === 'w' ? 'white' : 'black',
            lightSquareStyle: { backgroundColor: '#F6E7EA' },
            darkSquareStyle: { backgroundColor: '#D29AA9' },
            squareStyles: estilos,
            allowDragging: puedoMover,
            allowDrawingArrows: false,
            canDragPiece: ({ piece }) => puedoMover && piece.pieceType[0] === partida.turn(),
            onPieceDrop: ({ sourceSquare, targetSquare }) => (puedoMover && targetSquare ? mover(sourceSquare, targetSquare) : false),
            onSquareClick: ({ piece, square }) => {
              if (!puedoMover) return
              if (elegida && destinos.some((m) => m.to === square)) return void mover(elegida, square)
              setElegida(piece && piece.pieceType[0] === partida.turn() && square !== elegida ? square : null)
            },
          }}
        />
      </div>
      {relojDe(abajo)}
      {reloj && !reloj.desde && !ganador && <p className="text-center text-xs text-suave">Los relojes arrancan con la primera jugada de las blancas.</p>}
      {aviso && <p className="pop text-center font-titulo text-lg text-rosa">{aviso}</p>}
    </div>
  )
}

// ---- opciones antes de empezar ----
type Preferencias = { color: Color | 'azar'; minutos: number; nivel: number }
const GUARDADO = 'rincon.ajedrez-opciones'
function leerPreferencias(modo: string): Preferencias {
  const base: Preferencias = { color: 'azar', minutos: modo === 'distancia' ? 0 : 10, nivel: 2 }
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(`${GUARDADO}.${modo}`) ?? '{}') }
  } catch {
    return base
  }
}

function Opciones<T extends string | number>({ titulo, valor, opciones, elegir }: { titulo: string; valor: T; opciones: { valor: T; texto: string }[]; elegir: (v: T) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm text-suave">{titulo}</legend>
      <div className="flex rounded-full bg-rosa-claro/70 p-1">
        {opciones.map((o) => (
          <button key={o.valor} type="button" aria-pressed={o.valor === valor} onClick={() => elegir(o.valor)}
            className={`flex-1 rounded-full py-2 text-sm transition-colors ${o.valor === valor ? 'bg-white text-rosa shadow-sm' : 'text-suave'}`}>
            {o.texto}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

function Preparar({ yo, modo, nombre, alListo }: PropsPreparar<EstadoAjedrez>) {
  const [p, setP] = useState(() => leerPreferencias(modo))
  const cambiar = (c: Partial<Preferencias>) => setP((x) => ({ ...x, ...c }))
  useEffect(() => {
    if (modo === 'compu') precalentar()
  }, [modo])

  function empezar() {
    try {
      localStorage.setItem(`${GUARDADO}.${modo}`, JSON.stringify(p))
    } catch {
      // sin memoria de opciones no pasa nada
    }
    const mio: Color = p.color === 'azar' ? (Math.random() < 0.5 ? 'w' : 'b') : p.color
    const blancas: Rol = mio === 'w' ? yo : otro(yo)
    const ms = p.minutos * 60000
    alListo({
      estado: {
        fen: new Chess().fen(),
        blancas,
        reloj: modo !== 'compu' && ms ? { base: ms, w: ms, b: ms, desde: null } : undefined,
        nivel: modo === 'compu' ? p.nivel : undefined,
      },
      turno: blancas,
    })
  }

  return (
    <div className="flex flex-col gap-5 rounded-2xl bg-white p-4">
      <Opciones titulo={modo === 'mismo' ? `${nombre(yo)} juega con` : 'Jugás con'} valor={p.color} elegir={(color) => cambiar({ color })}
        opciones={[{ valor: 'w', texto: '♔ Blancas' }, { valor: 'b', texto: '♚ Negras' }, { valor: 'azar', texto: 'Al azar' }]} />
      {modo !== 'compu' && (
        <Opciones titulo="Tiempo para cada uno" valor={p.minutos} elegir={(minutos) => cambiar({ minutos })}
          opciones={[{ valor: 5, texto: '5 min' }, { valor: 10, texto: '10 min' }, { valor: 20, texto: '20 min' }, { valor: 0, texto: 'Sin límite' }]} />
      )}
      {modo === 'distancia' && (
        <p className="-mt-3 text-xs text-suave">
          {p.minutos ? 'Con tiempo conviene que estén los dos conectados a la vez.' : 'Sin límite, cada uno mueve cuando puede: la partida puede durar días.'}
        </p>
      )}
      {modo === 'compu' && (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-2 text-sm text-suave">Nivel de la compu</legend>
          {NIVELES.map((n, i) => (
            <button key={n.nombre} type="button" aria-pressed={p.nivel === i + 1} onClick={() => cambiar({ nivel: i + 1 })}
              className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left ${p.nivel === i + 1 ? 'border-rosa bg-rosa-claro/60' : 'border-borde'}`}>
              <span>
                <span className="font-medium">{i + 1}. {n.nombre}</span>
                <span className="block text-xs text-suave">{n.detalle}</span>
              </span>
              <span className="text-dorado" aria-hidden>{'★'.repeat(i + 1)}</span>
            </button>
          ))}
        </fieldset>
      )}
      <button type="button" className={boton} onClick={empezar}>
        {modo === 'distancia' ? `Desafiar a ${nombre(otro(yo))}` : 'Empezar'}
      </button>
    </div>
  )
}

export const ajedrez: DefJuego<EstadoAjedrez> = {
  juego: 'ajedrez',
  nombre: 'Ajedrez',
  lema: 'Tocá una pieza y después a dónde va',
  modos: ['mismo', 'compu'],
  Preparar,
  compu,
  Tablero,
}
