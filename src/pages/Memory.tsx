import {
  IconApple, IconBalloon, IconBeach, IconBike, IconButterfly, IconCake, IconCamera, IconCat, IconCoffee, IconCookie, IconDog, IconFlower,
  IconGift, IconHeart, IconIceCream, IconLeaf, IconMoon, IconMountain, IconMusic, IconPizza, IconPlane, IconSnowflake, IconStar, IconSun, type Icon,
} from '@tabler/icons-react'
import { useEffect, useRef, useState } from 'react'
import { Pantalla } from '../components/Pantalla'
import { datos, useLista } from '../lib/datos'
import { boton, tarjeta } from '../lib/estilos'
import { festejar } from '../lib/festejo'
import { useSesion } from '../lib/sesion'
import type { Foto, Juego, Marca } from '../lib/tipos'

// Cada nivel tiene su propio récord ("memory" es el de siempre, el fácil)
const NIVELES: { id: string; nombre: string; pares: number; columnas: string; juego: Juego }[] = [
  { id: 'facil', nombre: 'Fácil', pares: 6, columnas: 'grid-cols-4', juego: 'memory' },
  { id: 'medio', nombre: 'Medio', pares: 8, columnas: 'grid-cols-4', juego: 'memory-medio' },
  { id: 'dificil', nombre: 'Difícil', pares: 10, columnas: 'grid-cols-4', juego: 'memory-dificil' },
  { id: 'experto', nombre: 'Experto', pares: 15, columnas: 'grid-cols-5', juego: 'memory-experto' },
]
type Nivel = (typeof NIVELES)[number]
const GUARDADO = 'rincon.memory-nivel'
const nivelGuardado = () => {
  try {
    return NIVELES.find((n) => n.id === localStorage.getItem(GUARDADO)) ?? NIVELES[0]
  } catch {
    return NIVELES[0]
  }
}

// Si no hay fotos suficientes, se completa con dibujos
const dibujos: Icon[] = [
  IconHeart, IconSun, IconStar, IconMoon, IconCoffee, IconMusic, IconCake, IconFlower, IconPlane, IconCamera, IconPizza, IconGift,
  IconCat, IconDog, IconBike, IconIceCream, IconSnowflake, IconBalloon, IconLeaf, IconApple, IconCookie, IconMountain, IconBeach, IconButterfly,
]

type Cara = { clave: string; foto?: string; Dibujo?: Icon }
type Ficha = { id: number; cara: Cara }

function barajar<T>(lista: T[]): T[] {
  const b = [...lista]
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}

function repartir(fotos: Foto[], pares: number): Ficha[] {
  const caras: Cara[] = barajar(fotos).slice(0, pares).map((f) => ({ clave: f.id, foto: f.mini }))
  for (const [i, Dibujo] of barajar(dibujos).entries()) {
    if (caras.length >= pares) break
    caras.push({ clave: `dibujo${i}`, Dibujo })
  }
  return barajar([...caras, ...caras]).map((cara, id) => ({ id, cara }))
}

const mejor = (marcas: Marca[], rol: string, juego: Juego) =>
  marcas.filter((m) => m.juego === juego && m.rol === rol).reduce<number | undefined>((a, m) => (a === undefined || m.valor < a ? m.valor : a), undefined)

export function Memory() {
  const { rol } = useSesion()
  const fotos = useLista('fotos')
  const records = useLista('records')
  const [fichas, setFichas] = useState<Ficha[] | null>(null)
  const [giradas, setGiradas] = useState<number[]>([])
  const [encontradas, setEncontradas] = useState<Set<string>>(new Set())
  const [movimientos, setMovimientos] = useState(0)
  const [resultado, setResultado] = useState<{ nuevoRecord: boolean } | null>(null)
  const reloj = useRef<number>(undefined)
  const [nivel, setNivel] = useState<Nivel>(nivelGuardado)

  const otro = rol === 'autor' ? 'pareja' : 'autor'
  const miRecord = mejor(records.lista, rol, nivel.juego)
  const suRecord = mejor(records.lista, otro, nivel.juego)
  const ganado = !!fichas && encontradas.size === fichas.length / 2

  function empezar(n: Nivel = nivel) {
    clearTimeout(reloj.current)
    setFichas(repartir(fotos.lista, n.pares))
    setGiradas([])
    setEncontradas(new Set())
    setMovimientos(0)
    setResultado(null)
  }

  useEffect(() => {
    if (!fotos.cargando && !fichas) empezar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fotos.cargando])

  useEffect(() => () => clearTimeout(reloj.current), [])

  useEffect(() => {
    if (!ganado || resultado) return
    setResultado({ nuevoRecord: miRecord === undefined || movimientos < miRecord })
    festejar('confeti')
    records.hacer(() => datos.guardarRecord(nivel.juego, movimientos, rol))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ganado])

  function tocar(f: Ficha) {
    if (!fichas || giradas.length === 2 || giradas.includes(f.id) || encontradas.has(f.cara.clave)) return
    const nuevas = [...giradas, f.id]
    setGiradas(nuevas)
    if (nuevas.length < 2) return
    setMovimientos((m) => m + 1)
    const [a, b] = nuevas.map((id) => fichas[id])
    if (a.cara.clave === b.cara.clave) {
      setEncontradas((s) => new Set(s).add(a.cara.clave))
      setGiradas([])
    } else {
      reloj.current = window.setTimeout(() => setGiradas([]), 900)
    }
  }

  function cambiarNivel(n: Nivel) {
    setNivel(n)
    try {
      localStorage.setItem(GUARDADO, n.id)
    } catch {
      // no pasa nada si no se puede recordar
    }
    empezar(n)
  }

  return (
    <Pantalla volver={{ a: '/juegos', texto: 'Juegos' }} antetitulo="Encontrá los pares" titulo="Memory">
      {(fotos.error || records.error) && <p role="alert" className="text-sm text-rosa">{fotos.error || records.error}</p>}
      <div role="tablist" aria-label="Nivel" className="flex rounded-full bg-rosa-claro/70 p-1">
        {NIVELES.map((n) => (
          <button key={n.id} type="button" role="tab" aria-selected={n.id === nivel.id} onClick={() => cambiarNivel(n)}
            className={`flex-1 rounded-full py-2 text-[13px] transition-colors ${n.id === nivel.id ? 'bg-white text-rosa shadow-sm' : 'text-suave'}`}>
            {n.nombre}
          </button>
        ))}
      </div>
      <div className="flex justify-between text-sm text-suave" aria-live="polite">
        <span>Movimientos: {movimientos}</span>
        <span>Pares: {encontradas.size} de {nivel.pares}</span>
      </div>

      <div className={`grid ${nivel.columnas} ${nivel.pares > 10 ? 'gap-1.5' : 'gap-2'}`}>
        {fichas?.map((f, i) => {
          const visible = giradas.includes(f.id) || encontradas.has(f.cara.clave)
          const { foto, Dibujo } = f.cara
          return (
            <button
              key={f.id}
              onClick={() => tocar(f)}
              aria-label={visible ? `Carta ${i + 1}, descubierta` : `Carta ${i + 1}`}
              className="aspect-square perspective-[600px]"
            >
              <div className={`relative size-full transition-transform duration-500 transform-3d motion-reduce:transition-none ${visible ? 'rotate-y-180' : ''}`}>
                <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-rosa-claro text-rosa backface-hidden">
                  <IconFlower size={22} stroke={1.4} aria-hidden />
                </div>
                <div className={`absolute inset-0 flex rotate-y-180 items-center justify-center overflow-hidden rounded-xl border bg-white backface-hidden ${encontradas.has(f.cara.clave) ? 'border-salvia' : 'border-borde'}`}>
                  {foto ? <img src={foto} alt="" className="size-full object-cover" /> : Dibujo && <Dibujo size={30} stroke={1.5} className="text-rosa" aria-hidden />}
                </div>
              </div>
            </button>
          )
        })}
      </div>

      {resultado && (
        <div className={`${tarjeta} aparecer-rapido flex flex-col items-center gap-1 text-center`}>
          <p className="font-titulo text-xl">{resultado.nuevoRecord ? '¡Nuevo récord!' : '¡Completado!'}</p>
          <p className="text-sm text-suave">En {movimientos} movimientos</p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 text-center">
        <div className="rounded-2xl bg-rosa-claro/60 p-3">
          <p className="text-xs text-suave">Tu récord ({nivel.nombre.toLowerCase()})</p>
          <p className="font-titulo text-2xl">{miRecord ?? '–'}</p>
        </div>
        <div className="rounded-2xl bg-salvia-claro p-3">
          <p className="text-xs text-suave">Récord de tu pareja</p>
          <p className="font-titulo text-2xl">{suRecord ?? '–'}</p>
        </div>
      </div>

      <button className={ganado ? boton : 'text-sm text-suave underline'} onClick={() => empezar()}>
        {ganado ? 'Jugar otra vez' : 'Volver a repartir'}
      </button>
      {!fotos.cargando && fotos.lista.length < nivel.pares && (
        <p className="text-center text-xs text-suave">Con {nivel.pares} fotos o más en la galería, este nivel usa solo fotos de ustedes.</p>
      )}
    </Pantalla>
  )
}
