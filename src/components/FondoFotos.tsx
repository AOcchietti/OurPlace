import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useLista } from '../lib/datos'
import { usePreferencias, type Intensidad } from '../lib/preferencias'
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

// El velo con el color de fondo: arriba más tapado para que el título se lea
const velos: Record<Intensidad, string> = {
  suave: 'from-fondo/95 via-fondo/75 to-fondo/85',
  normal: 'from-fondo/85 via-fondo/45 to-fondo/70',
  fuerte: 'from-fondo/75 via-fondo/35 to-fondo/55',
}

export function FondoFotos({ fotos, intensidad = 'normal' }: { fotos: Foto[]; intensidad?: Intensidad }) {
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
      <div className={`absolute inset-0 bg-linear-to-b ${velos[intensidad]}`} />
    </div>
  )
}

// Variante "una foto": una sola foto grande que se acerca despacito y cambia cada 8 segundos
export function FotoSola({ fotos, intensidad = 'normal' }: { fotos: Foto[]; intensidad?: Intensidad }) {
  const [i, setI] = useState(() => Math.floor(Math.random() * Math.max(1, fotos.length)))
  const [capas, setCapas] = useState<{ src: string; n: number }[]>([])
  const foto = fotos.length ? fotos[i % fotos.length] : undefined
  useEffect(() => {
    if (fotos.length < 2) return
    const reloj = setInterval(() => document.visibilityState === 'visible' && setI((x) => x + 1), 8000)
    return () => clearInterval(reloj)
  }, [fotos.length])
  useEffect(() => {
    if (!foto) return
    setCapas((c) => (c.at(-1)?.src === foto.url ? c : [...c.slice(-1), { src: foto.url, n: (c.at(-1)?.n ?? 0) + 1 }]))
    // La siguiente se baja antes, así el cambio es suave
    const proxima = fotos[(i + 1) % fotos.length]
    if (proxima) new Image().src = proxima.url
  }, [foto, fotos, i])
  if (!foto) return null
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {capas.map((c, k) => (
        <img key={c.n} src={c.src} alt="" decoding="async" className={`paneo absolute inset-0 size-full object-cover ${k > 0 ? 'fundido' : ''}`} />
      ))}
      <div className={`absolute inset-0 bg-linear-to-b ${velos[intensidad]}`} />
    </div>
  )
}

// El fondo de toda la app: en las secciones principales sí; adentro de un juego y en la galería no
export function FondoApp() {
  const { pathname } = useLocation()
  const pref = usePreferencias()
  const fotos = useLista('fotos')
  const albumes = useLista('albumes')
  const lista = useMemo(() => {
    const album = pref.album ? albumes.lista.find((a) => a.id === pref.album) : undefined
    const delAlbum = album ? fotos.lista.filter((f) => album.fotos.includes(f.id)) : []
    return delAlbum.length ? delAlbum : fotos.lista
  }, [pref.album, albumes.lista, fotos.lista])
  const adentroDeUnJuego = /^\/juegos\/(?!podio$)[^/]+/.test(pathname)
  if (adentroDeUnJuego || pathname === '/galeria' || pathname === '/chat' || pref.fondo === 'nada') return null
  return pref.fondo === 'foto' ? <FotoSola fotos={lista} intensidad={pref.intensidad} /> : <FondoFotos fotos={lista} intensidad={pref.intensidad} />
}
