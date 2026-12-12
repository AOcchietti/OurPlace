import type { Rol } from '../lib/tipos'
import { useEffect } from 'react'
import { sonar } from '../lib/sonidos'
import { alAzar, otro, type DefJuego, type PropsTablero } from './tipos'

const COLS = 7
const FILAS = 6
export type EstadoCuatro = { celdas: (Rol | null)[]; ultima?: number; linea?: number[] }
const color: Record<Rol, string> = { autor: '#A8465F', pareja: '#D9A441' }

export function caer(celdas: (Rol | null)[], col: number) {
  for (let f = FILAS - 1; f >= 0; f--) if (!celdas[f * COLS + col]) return f * COLS + col
  return -1
}

// Si la ficha i completa cuatro seguidas, devuelve esas casillas
export function linea(celdas: (Rol | null)[], i: number): number[] | null {
  const quien = celdas[i]
  const f0 = Math.floor(i / COLS)
  const c0 = i % COLS
  for (const [df, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const seguidas = [i]
    for (const s of [1, -1]) {
      let f = f0 + df * s
      let c = c0 + dc * s
      while (f >= 0 && f < FILAS && c >= 0 && c < COLS && celdas[f * COLS + c] === quien) {
        seguidas.push(f * COLS + c)
        f += df * s
        c += dc * s
      }
    }
    if (seguidas.length >= 4) return seguidas
  }
  return null
}

function Tablero({ estado, turno, ganador, puedoJugar, nombre, jugar }: PropsTablero<EstadoCuatro>) {
  const { celdas, ultima, linea: ganadora } = estado
  // Suena cuando aparece una ficha nueva (la propia o la del otro), al terminar de caer
  const filaUltima = ultima === undefined ? 0 : Math.floor(ultima / COLS)
  useEffect(() => {
    if (ultima === undefined) return
    const t = setTimeout(() => sonar('ficha'), 180 + filaUltima * 45)
    return () => clearTimeout(t)
  }, [ultima, filaUltima])

  function soltar(col: number) {
    const i = caer(celdas, col)
    if (i < 0 || !puedoJugar) return
    const nuevas = [...celdas]
    nuevas[i] = turno
    const l = linea(nuevas, i)
    const fin = l ? turno : nuevas.every(Boolean) ? 'empate' : undefined
    jugar({ estado: { celdas: nuevas, ultima: i, linea: l ?? undefined }, turno: fin ? turno : otro(turno), ganador: fin })
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-center gap-4 text-sm">
        {(['autor', 'pareja'] as const).map((r) => (
          <span key={r} className={`flex items-center gap-1.5 ${!ganador && turno === r ? 'font-medium text-tinta' : 'text-suave'}`}>
            <span className="size-3.5 rounded-full" style={{ background: color[r] }} /> {nombre(r)}
          </span>
        ))}
      </div>
      {/* El tablero recorta: la ficha nueva entra desde el borde de arriba y baja por su columna */}
      <div data-sin-toque className="grid grid-cols-7 gap-1 overflow-hidden rounded-2xl bg-rosa-claro p-2">
        {Array.from({ length: COLS }, (_, col) => (
          <button key={col} type="button" onClick={() => soltar(col)} disabled={!puedoJugar || caer(celdas, col) < 0}
            aria-label={`Columna ${col + 1}`} className="flex flex-col gap-1 rounded-xl p-0.5 enabled:active:bg-white/40">
            {Array.from({ length: FILAS }, (_, f) => {
              const i = f * COLS + col
              const quien = celdas[i]
              return (
                <span key={f} className="relative aspect-square w-full rounded-full bg-white">
                  {quien && (
                    <span
                      className={`absolute inset-0 z-[1] rounded-full ${i === ultima ? 'caer-ficha' : ''}`}
                      style={{ '--filas': f + 1 } as React.CSSProperties}
                    >
                      <span
                        className={`block size-full rounded-full ${ganadora?.includes(i) ? 'latir ring-4 ring-white ring-inset' : ''}`}
                        style={{ background: color[quien] }}
                      />
                    </span>
                  )}
                </span>
              )
            })}
          </button>
        ))}
      </div>
    </div>
  )
}

export const cuatro: DefJuego<EstadoCuatro> = {
  juego: 'cuatro',
  nombre: '4 en raya',
  lema: 'Cuatro seguidas y ganás',
  modos: ['mismo'],
  inicial: (yo) => ({ estado: { celdas: Array(COLS * FILAS).fill(null) }, turno: alAzar(yo, otro(yo)) }),
  Tablero,
}
