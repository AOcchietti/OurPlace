import { useEffect, useRef, useState } from 'react'
import { sonar } from '../lib/sonidos'
import { boton } from '../lib/estilos'
import type { Plan } from '../lib/tipos'

const colores = ['#E9A9B8', '#F6DCE2', '#C5D3C0', '#F2C4CF', '#E4ECE1']
const punto = (grados: number, r = 98) => {
  const a = (grados * Math.PI) / 180
  return `${100 + r * Math.sin(a)} ${100 - r * Math.cos(a)}`
}

export function Ruleta({ planes }: { planes: Plan[] }) {
  const [giro, setGiro] = useState(0)
  const [girando, setGirando] = useState(false)
  const [resultado, setResultado] = useState('')
  const reloj = useRef<number>(undefined)
  const n = planes.length
  const porcion = 360 / n

  useEffect(() => () => clearTimeout(reloj.current), [])

  function girar() {
    const elegido = Math.floor(Math.random() * n)
    const destino = 360 - (elegido + 0.5) * porcion // deja la porción bajo la flecha
    const sinAnimacion = matchMedia('(prefers-reduced-motion: reduce)').matches
    setGiro((g) => g + 1800 + ((((destino - g) % 360) + 360) % 360))
    setResultado('')
    setGirando(true)
    if (!sinAnimacion) for (let t = 0, paso = 40; t < 2800; paso *= 1.12, t += paso) window.setTimeout(() => sonar('ruleta'), t)
    reloj.current = window.setTimeout(() => {
      setResultado(planes[elegido].texto)
      setGirando(false)
      sonar('exito')
    }, sinAnimacion ? 0 : 3000)
  }

  if (n < 2) return <p className="text-center text-sm text-suave">Agregá al menos dos planes para girar.</p>

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative w-full max-w-72">
        <div className="absolute top-0 left-1/2 z-10 h-0 w-0 -translate-x-1/2 border-x-[10px] border-t-[18px] border-x-transparent border-t-rosa" />
        <svg
          viewBox="0 0 200 200"
          className="w-full transition-transform duration-[3000ms] ease-out motion-reduce:transition-none"
          style={{ transform: `rotate(${giro}deg)` }}
          role="img"
          aria-label={`Ruleta con ${n} planes`}
        >
          {planes.map((p, i) => {
            const medio = (i + 0.5) * porcion
            const corto = p.texto.length > 13 ? `${p.texto.slice(0, 12)}…` : p.texto
            return (
              <g key={p.id}>
                <path d={`M100 100 L${punto(i * porcion)} A98 98 0 ${porcion > 180 ? 1 : 0} 1 ${punto((i + 1) * porcion)} Z`} fill={colores[i === n - 1 && n % colores.length === 1 ? 2 : i % colores.length]} stroke="#FDF6F5" strokeWidth="2" />
                <text x={medio > 180 ? 52 : 148} y="100" textAnchor="middle" dominantBaseline="middle" fontSize={n > 10 ? 7 : 9} fill="#4A2F38" transform={`rotate(${medio > 180 ? medio + 90 : medio - 90} 100 100)`}>{corto}</text>
              </g>
            )
          })}
          <circle cx="100" cy="100" r="10" fill="#fff" />
        </svg>
      </div>
      <p aria-live="polite" className="min-h-7 font-titulo text-xl">{resultado}</p>
      <button className={`${boton} w-full`} onClick={girar} disabled={girando}>Girar</button>
    </div>
  )
}
