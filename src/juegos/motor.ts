// La compu del ajedrez. Del nivel 2 en adelante usa Stockfish (public/stockfish, licencia GPL-3),
// que corre en segundo plano y se descarga recién la primera vez que alguien juega contra la compu.
import { Chess, type Move } from 'chess.js'

export const NIVELES = [
  { nombre: 'Aprendiz', detalle: 'Juega casi al azar' },
  { nombre: 'Fácil', detalle: 'Se equivoca seguido' },
  { nombre: 'Intermedio', detalle: 'Te va a hacer pensar' },
  { nombre: 'Difícil', detalle: 'Juega en serio' },
  { nombre: 'Maestro', detalle: 'Casi imposible de ganar' },
] as const

// Cómo juega Stockfish en cada nivel (el 1 no lo usa)
const AJUSTES: Record<number, { habilidad: number; profundidad?: number; tiempo: number }> = {
  2: { habilidad: 0, profundidad: 2, tiempo: 150 },
  3: { habilidad: 6, profundidad: 8, tiempo: 400 },
  4: { habilidad: 13, profundidad: 14, tiempo: 900 },
  5: { habilidad: 20, tiempo: 2000 },
}

const RUTA = '/stockfish/stockfish-19-lite-single.js'

let worker: Worker | null = null
let arranque: Promise<void> | null = null
let oyente: ((linea: string) => void) | null = null
let cola: Promise<unknown> = Promise.resolve()

function apagar() {
  worker?.terminate()
  worker = null
  arranque = null
}

function arrancar(): Promise<void> {
  if (arranque) return arranque
  arranque = new Promise<void>((bien, mal) => {
    const tope = setTimeout(() => mal(new Error('El motor tardó demasiado en arrancar')), 25000)
    try {
      worker = new Worker(RUTA)
    } catch (e) {
      clearTimeout(tope)
      return mal(e)
    }
    worker.onmessage = (e) => {
      const linea = String(e.data)
      if (linea === 'uciok') {
        clearTimeout(tope)
        bien()
      }
      oyente?.(linea)
    }
    worker.onerror = (e) => {
      clearTimeout(tope)
      mal(new Error(e.message || 'El motor falló'))
    }
    worker.postMessage('uci')
  })
  arranque.catch(apagar)
  return arranque
}

function esperarLinea(empieza: string, ms: number): Promise<string> {
  return new Promise((bien, mal) => {
    const tope = setTimeout(() => {
      oyente = null
      mal(new Error('El motor no respondió'))
    }, ms)
    oyente = (linea) => {
      if (!linea.startsWith(empieza)) return
      clearTimeout(tope)
      oyente = null
      bien(linea)
    }
  })
}

async function preguntarAStockfish(fen: string, nivel: number): Promise<string> {
  await arrancar()
  const w = worker!
  const a = AJUSTES[nivel]
  w.postMessage(`setoption name Skill Level value ${a.habilidad}`)
  w.postMessage('isready')
  await esperarLinea('readyok', 10000)
  w.postMessage(`position fen ${fen}`)
  const respuesta = esperarLinea('bestmove', a.tiempo + 15000)
  w.postMessage(a.profundidad ? `go depth ${a.profundidad} movetime ${a.tiempo}` : `go movetime ${a.tiempo}`)
  const linea = await respuesta
  return linea.split(' ')[1]
}

const VALOR: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

// Nivel 1 (y plan B si el motor no anda): elige al azar, con ganas de comer piezas.
// Con "pensar" mira una jugada para adelante y evita regalar piezas.
function jugadaSimple(partida: Chess, pensar: boolean): Move {
  const jugadas = partida.moves({ verbose: true })
  const mate = jugadas.find((m) => m.san.endsWith('#'))
  if (mate && pensar) return mate
  const puntaje = (m: Move) => {
    let p = (m.captured ? VALOR[m.captured] : 0) + (m.promotion ? 8 : 0)
    if (pensar) {
      partida.move(m)
      const peor = Math.max(0, ...partida.moves({ verbose: true }).map((r) => (r.captured ? VALOR[r.captured] : 0)))
      partida.undo()
      p -= peor
    }
    return p + Math.random() * (pensar ? 0.5 : 4)
  }
  return jugadas.map((m) => ({ m, p: puntaje(m) })).sort((a, b) => b.p - a.p)[0].m
}

// Devuelve la jugada de la compu en formato "e2e4" (o "e7e8q" si corona)
export function jugadaDeLaCompu(fen: string, nivel: number): Promise<string> {
  const partida = new Chess(fen)
  const deChess = (m: Move) => m.from + m.to + (m.promotion ?? '')
  if (nivel <= 1) return Promise.resolve(deChess(jugadaSimple(partida, false)))
  const pedido = cola.then(async () => {
    try {
      const uci = await preguntarAStockfish(fen, nivel)
      if (uci && uci !== '(none)') return uci
    } catch {
      apagar()
    }
    return deChess(jugadaSimple(partida, true))
  })
  cola = pedido.catch(() => undefined)
  return pedido
}

// Para empezar a bajar el motor apenas se elige jugar contra la compu
export function precalentar() {
  arrancar().catch(() => undefined)
}
