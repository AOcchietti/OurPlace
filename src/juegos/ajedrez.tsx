import { Chess, type Square } from 'chess.js'
import { useMemo, useState, type CSSProperties } from 'react'
import { Chessboard } from 'react-chessboard'
import type { Rol } from '../lib/tipos'
import { alAzar, otro, type DefJuego, type PropsTablero } from './tipos'

export type EstadoAjedrez = { fen: string; blancas: Rol; ultima?: [string, string] }

function Tablero({ estado, turno, ganador, yo, puedoJugar, local, nombre, jugar }: PropsTablero<EstadoAjedrez>) {
  const partida = useMemo(() => new Chess(estado.fen), [estado.fen])
  const [elegida, setElegida] = useState<string | null>(null)
  const colorDe = (r: Rol) => (r === estado.blancas ? 'w' : 'b')
  const rolDe = (c: 'w' | 'b') => (c === 'w' ? estado.blancas : otro(estado.blancas))
  const puedoMover = puedoJugar && partida.turn() === colorDe(yo)
  const destinos = elegida ? partida.moves({ square: elegida as Square, verbose: true }) : []

  function mover(de: string, a: string) {
    const copia = new Chess(estado.fen)
    try {
      copia.move({ from: de, to: a, promotion: 'q' })
    } catch {
      return false
    }
    setElegida(null)
    const fin = copia.isCheckmate() ? turno : copia.isDraw() ? 'empate' : undefined
    jugar({ estado: { ...estado, fen: copia.fen(), ultima: [de, a] }, turno: fin ? turno : rolDe(copia.turn()), ganador: fin })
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

  const aviso = ganador ? (partida.isCheckmate() ? 'Jaque mate' : ganador === 'empate' ? 'Tablas' : '') : partida.inCheck() ? '¡Jaque!' : ''

  return (
    <div className="flex flex-col gap-2">
      {!local && (
        <p className="text-center text-xs text-suave">
          Blancas: {nombre(estado.blancas)} · Negras: {nombre(otro(estado.blancas))}
        </p>
      )}
      <div className="overflow-hidden rounded-xl">
        <Chessboard
          options={{
            id: 'ajedrez',
            position: estado.fen,
            boardOrientation: local || colorDe(yo) === 'w' ? 'white' : 'black',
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
      {aviso && <p className="pop text-center font-titulo text-lg text-rosa">{aviso}</p>}
    </div>
  )
}

export const ajedrez: DefJuego<EstadoAjedrez> = {
  juego: 'ajedrez',
  nombre: 'Ajedrez',
  lema: 'Tocá una pieza y después a dónde va',
  modoLocal: 'mismo',
  nombresLocales: { autor: 'Blancas', pareja: 'Negras' },
  inicial: (yo, local) => {
    // En el mismo celular, "Blancas" siempre arranca; a distancia se sortea
    const blancas = local ? 'autor' : alAzar(yo, otro(yo))
    return { estado: { fen: new Chess().fen(), blancas }, turno: blancas }
  },
  Tablero,
}
