import { useEffect, useMemo, useRef, useState } from 'react'
import type { Foto } from '../lib/tipos'

// Fondo del inicio: un collage de fotos que van cambiando de a una, con fundido, como un salvapantallas.
// Queda detrás de todo y tapado en parte por el color de fondo, para que se lea bien lo de adelante.
const COLUMNAS = 3
const POR_COLUMNA = 5
const TOTAL = COLUMNAS * POR_COLUMNA
const CADA = 2600 // ms entre cambio y cambio
// Alturas distintas para que parezca un collage y no una grilla
const formas = ['aspect-[3/4]', 'aspect-square', 'aspect-[4/5]', 'aspect-[3/4]', 'aspect-[5/4]']

function Cuadro({ src, forma, demora }: { src: string; forma: string; demora: number }) {
  // Se guardan la foto que estaba y la nueva, para pasar de una a otra con un fundido
  const [capas, setCapas] = useState([{ src, n: 0 }])
  useEffect(() => {
    setCapas((c) => (c[c.length - 1].src === src ? c : [...c.slice(-1), { src, n: c[c.length - 1].n + 1 }]))
  }, [src])
  return (
    <div className={`relative overflow-hidden rounded-2xl bg-rosa-claro ${forma}`}>
      {capas.map((c, i) => (
        <img key={c.n} src={c.src} alt="" loading="lazy" decoding="async" style={{ animationDelay: `-${demora}s` }}
          className={`paneo absolute inset-0 size-full object-cover ${i > 0 ? 'fundido' : ''}`} />
      ))}
    </div>
  )
}

export function FondoFotos({ fotos }: { fotos: Foto[] }) {
  // Qué foto muestra cada cuadro (posición en la lista de fotos)
  const [cuadros, setCuadros] = useState<number[]>(() => Array.from({ length: TOTAL }, (_, i) => i))
  const siguiente = useRef(TOTAL)
  const demoras = useMemo(() => Array.from({ length: TOTAL }, () => Math.random() * 14), [])

  useEffect(() => {
    if (fotos.length < 2) return
    const reloj = setInterval(() => {
      if (document.visibilityState !== 'visible') return
      const nueva = siguiente.current++
      const cual = Math.floor(Math.random() * TOTAL)
      setCuadros((c) => c.map((x, i) => (i === cual ? nueva : x)))
    }, CADA)
    return () => clearInterval(reloj)
  }, [fotos.length])

  if (!fotos.length) return null
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute -inset-x-3 -top-10 flex gap-1.5 opacity-90">
        {Array.from({ length: COLUMNAS }, (_, col) => (
          <div key={col} className={`flex flex-1 flex-col gap-1.5 ${col === 1 ? '-translate-y-16' : ''}`}>
            {Array.from({ length: POR_COLUMNA }, (_, fila) => {
              const i = col * POR_COLUMNA + fila
              return <Cuadro key={i} src={fotos[cuadros[i] % fotos.length].mini} forma={formas[(fila + col * 2) % formas.length]} demora={demoras[i]} />
            })}
          </div>
        ))}
      </div>
      {/* Velo con el color de fondo: arriba más tapado para que el título se lea */}
      <div className="absolute inset-0 bg-linear-to-b from-fondo/90 via-fondo/60 to-fondo/80" />
    </div>
  )
}
