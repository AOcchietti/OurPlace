import { useState } from 'react'
import { festejar } from '../lib/festejo'
import { sonar } from '../lib/sonidos'

const GOLPES = 5
const pistas = ['Tocá el regalo', 'Más fuerte', 'Dale, un poco más', 'Casi…', '¡Una más!', '¡Sorpresa!']
const grietas = [
  'M58 100 l12 14 l-6 10 l10 12',
  'M142 96 l-10 16 l8 8 l-6 16',
  'M66 172 l14 -12 l6 6 l12 -10',
  'M152 152 l-14 -6 l-4 10 l-12 -4',
]

// Un regalo que hay que tocar varias veces hasta que se rompe
export function Romper({ alRomper }: { alRomper: () => void }) {
  const [golpes, setGolpes] = useState(0)
  const roto = golpes >= GOLPES

  function tocar() {
    if (roto) return
    const n = golpes + 1
    setGolpes(n)
    navigator.vibrate?.(n === GOLPES ? [30, 40, 80] : 15)
    sonar(n === GOLPES ? 'romper' : 'ficha')
    if (n === GOLPES) {
      festejar('confeti')
      setTimeout(() => festejar('corazones'), 400)
      setTimeout(alRomper, 1400)
    }
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <button
        type="button"
        onClick={tocar}
        aria-label={roto ? 'Regalo abierto' : `Regalo cerrado. Tocalo para abrirlo (faltan ${GOLPES - golpes})`}
        className="rounded-full p-2"
      >
        <svg key={golpes} viewBox="0 0 200 200" width="230" height="230" className={roto ? 'explotar' : golpes ? 'sacudir' : 'latir'}>
          <rect x="42" y="88" width="116" height="92" rx="10" fill="#E9A9B8" />
          <rect x="92" y="88" width="16" height="92" fill="#A8465F" />
          {grietas.slice(0, golpes).map((d) => (
            <path key={d} d={d} stroke="#FDF6F5" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          ))}
          <g transform={`translate(0 ${-golpes * 3}) rotate(${-golpes * 2} 40 80)`}>
            <rect x="34" y="66" width="132" height="28" rx="8" fill="#F2C4CF" />
            <rect x="92" y="66" width="16" height="28" fill="#A8465F" />
            <path d="M100 66 C 78 34, 54 50, 74 64 Z" fill="#A8465F" />
            <path d="M100 66 C 122 34, 146 50, 126 64 Z" fill="#A8465F" />
            <circle cx="100" cy="64" r="7" fill="#8C3249" />
          </g>
        </svg>
      </button>
      <p aria-live="polite" className="font-titulo text-xl text-rosa">{pistas[golpes]}</p>
    </div>
  )
}
