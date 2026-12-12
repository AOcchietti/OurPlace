import {
  IconApple, IconBalloon, IconBeach, IconBike, IconButterfly, IconCake, IconCamera, IconCat, IconCoffee, IconCookie, IconDog, IconFlower,
  IconGift, IconHeart, IconIceCream, IconLeaf, IconMoon, IconMountain, IconMusic, IconPizza, IconPlane, IconSnowflake, IconStar, IconSun, type Icon,
} from '@tabler/icons-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLista } from '../lib/datos'
import { sonar } from '../lib/sonidos'
import { boton } from '../lib/estilos'
import type { Foto, Resultado, Rol } from '../lib/tipos'
import { otro, type DefJuego, type PropsPreparar, type PropsTablero } from './tipos'

const NIVELES = [
  { id: 'facil', nombre: 'Fácil', pares: 6, columnas: 'grid-cols-4' },
  { id: 'medio', nombre: 'Medio', pares: 8, columnas: 'grid-cols-4' },
  { id: 'dificil', nombre: 'Difícil', pares: 10, columnas: 'grid-cols-4' },
  { id: 'experto', nombre: 'Experto', pares: 15, columnas: 'grid-cols-5' },
] as const
type NivelId = (typeof NIVELES)[number]['id']
const nivelDe = (id: string) => NIVELES.find((n) => n.id === id) ?? NIVELES[0]

export type EstadoMemory = {
  nivel: NivelId
  semilla: number // los dos reciben exactamente el mismo tablero
  // A distancia: cada uno juega su tablero; gana el que tarda menos
  inicio?: Partial<Record<Rol, number>>
  tiempos?: Partial<Record<Rol, { ms: number; movimientos: number }>>
  // En un mismo celular: de quién es cada par encontrado, en orden
  pares?: { clave: string; quien: Rol }[]
}

// Si no hay fotos suficientes, se completa con dibujos
const dibujos: Icon[] = [
  IconHeart, IconSun, IconStar, IconMoon, IconCoffee, IconMusic, IconCake, IconFlower, IconPlane, IconCamera, IconPizza, IconGift,
  IconCat, IconDog, IconBike, IconIceCream, IconSnowflake, IconBalloon, IconLeaf, IconApple, IconCookie, IconMountain, IconBeach, IconButterfly,
]

// Azar con semilla: la misma semilla da siempre el mismo orden
function azarCon(semilla: number) {
  let a = semilla >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function barajar<T>(lista: T[], azar: () => number) {
  const a = [...lista]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

type Cara = { clave: string; foto?: string; Dibujo?: Icon }
function repartir(fotos: Foto[], pares: number, semilla: number): Cara[] {
  const azar = azarCon(semilla)
  const ordenadas = [...fotos].sort((a, b) => a.id.localeCompare(b.id))
  const caras: Cara[] = barajar(ordenadas, azar).slice(0, pares).map((f) => ({ clave: f.id, foto: f.mini }))
  for (const [i, Dibujo] of barajar(dibujos, azar).entries()) {
    if (caras.length >= pares) break
    caras.push({ clave: `dibujo${i}`, Dibujo })
  }
  return barajar([...caras, ...caras], azar)
}

export const minutos = (ms: number, decimas = false) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}${decimas ? `.${Math.floor((Math.max(0, ms) % 1000) / 100)}` : ''}`
}
const colorDe: Record<Rol, string> = { autor: 'bg-rosa text-white', pareja: 'bg-salvia text-white' }
const bordeDe: Record<Rol, string> = { autor: 'border-rosa', pareja: 'border-salvia' }

// ---- el tablero de cartas ----
function Cartas({ caras, columnas, abiertas, encontradas, dueño, tocar }: {
  caras: Cara[]
  columnas: string
  abiertas: number[]
  encontradas: Set<string>
  dueño?: (clave: string) => Rol | undefined
  tocar: (i: number) => void
}) {
  return (
    <div data-sin-toque className={`grid ${columnas} ${caras.length > 20 ? 'gap-1.5' : 'gap-2'}`}>
      {caras.map((cara, i) => {
        const visible = abiertas.includes(i) || encontradas.has(cara.clave)
        const de = dueño?.(cara.clave)
        const { foto, Dibujo } = cara
        return (
          <button key={i} type="button" onClick={() => tocar(i)} aria-label={visible ? `Carta ${i + 1}, descubierta` : `Carta ${i + 1}`}
            className="aspect-square perspective-[600px]">
            <div className={`relative size-full transition-transform duration-500 transform-3d motion-reduce:transition-none ${visible ? 'rotate-y-180' : ''}`}>
              <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-rosa-claro text-rosa backface-hidden">
                <IconFlower size={22} stroke={1.4} aria-hidden />
              </div>
              <div className={`absolute inset-0 flex rotate-y-180 items-center justify-center overflow-hidden rounded-xl border-2 bg-white backface-hidden ${
                de ? bordeDe[de] : encontradas.has(cara.clave) ? 'border-salvia' : 'border-borde'}`}>
                {foto ? <img src={foto} alt="" className="size-full object-cover" /> : Dibujo && <Dibujo size={30} stroke={1.5} className="text-rosa" aria-hidden />}
              </div>
            </div>
          </button>
        )
      })}
    </div>
  )
}

// Lógica común: dar vuelta de a dos cartas. "alJugar" recibe la clave del par, o null si no coincidieron.
function useVueltas(caras: Cara[] | null, encontradas: Set<string>, bloqueado: boolean, alJugar: (par: string | null) => void) {
  const [abiertas, setAbiertas] = useState<number[]>([])
  const reloj = useRef<number>(undefined)
  useEffect(() => () => clearTimeout(reloj.current), [])
  function tocar(i: number) {
    if (!caras || bloqueado || abiertas.length === 2 || abiertas.includes(i) || encontradas.has(caras[i].clave)) return
    const nuevas = [...abiertas, i]
    setAbiertas(nuevas)
    sonar('voltear')
    if (nuevas.length < 2) return
    const [a, b] = nuevas.map((x) => caras[x])
    if (a.clave === b.clave) {
      setAbiertas([])
      sonar('par')
      alJugar(a.clave)
    } else {
      alJugar(null)
      reloj.current = window.setTimeout(() => setAbiertas([]), 900)
    }
  }
  return { abiertas, tocar }
}

// ---- A distancia: contra reloj ----
type Progreso = { encontradas: string[]; movimientos: number }
function leerProgreso(clave: string): Progreso {
  try {
    return { encontradas: [], movimientos: 0, ...JSON.parse(localStorage.getItem(clave) ?? '{}') }
  } catch {
    return { encontradas: [], movimientos: 0 }
  }
}

function ContraReloj({ estado, yo, ganador, nombre, poner, id, caras }: PropsTablero<EstadoMemory> & { caras: Cara[] }) {
  const nivel = nivelDe(estado.nivel)
  const guardado = `rincon.memory.${id}.${yo}`
  const mio = estado.tiempos?.[yo]
  const suyo = estado.tiempos?.[otro(yo)]
  const [progreso, setProgreso] = useState<Progreso>(() => leerProgreso(guardado))
  const [inicio, setInicio] = useState<number | undefined>(estado.inicio?.[yo])
  const [ahora, setAhora] = useState(() => Date.now())
  const encontradas = useMemo(() => new Set(progreso.encontradas), [progreso.encontradas])
  const terminado = !!mio || !!ganador || encontradas.size === nivel.pares
  const enviado = useRef(false)

  useEffect(() => {
    if (estado.inicio?.[yo]) setInicio(estado.inicio[yo])
  }, [estado.inicio, yo])
  useEffect(() => {
    if (!inicio || terminado) return
    const t = setInterval(() => setAhora(Date.now()), 250)
    return () => clearInterval(t)
  }, [inicio, terminado])

  function guardar(p: Progreso) {
    setProgreso(p)
    try {
      localStorage.setItem(guardado, JSON.stringify(p))
    } catch {
      // seguimos igual
    }
  }
  const { abiertas, tocar } = useVueltas(caras, encontradas, terminado, (par) =>
    guardar({ encontradas: par ? [...progreso.encontradas, par] : progreso.encontradas, movimientos: progreso.movimientos + 1 }))

  function tocarCarta(i: number) {
    // El reloj arranca con la primera carta y queda anotado: salir y volver no lo frena
    if (!inicio) {
      const ya = Date.now()
      setInicio(ya)
      setAhora(ya)
      poner('inicio', ya, yo)
    }
    tocar(i)
  }

  // Al encontrar el último par se manda el tiempo
  useEffect(() => {
    if (mio || enviado.current || encontradas.size !== nivel.pares || !inicio) return
    enviado.current = true
    poner('tiempos', { ms: Date.now() - inicio, movimientos: progreso.movimientos }, yo)
    try {
      localStorage.removeItem(guardado)
    } catch {
      // nada
    }
  }, [encontradas.size, nivel.pares, inicio, mio, poner, yo, progreso.movimientos, guardado])

  const tiempo = mio ? mio.ms : inicio ? ahora - inicio : 0
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-2">
        <span className="font-mono text-2xl tabular-nums" aria-label={`Tiempo ${minutos(tiempo)}`}>⏱ {minutos(tiempo)}</span>
        <span className="text-right text-xs text-suave">
          Pares {mio ? nivel.pares : encontradas.size} de {nivel.pares}
          <br />
          {mio ? mio.movimientos : progreso.movimientos} movimientos
        </span>
      </div>
      {suyo && !mio && <p className="text-center text-sm text-rosa">A batir: {nombre(otro(yo))} tardó {minutos(suyo.ms, true)}</p>}
      {!inicio && !mio && <p className="text-center text-sm text-suave">El reloj arranca cuando das vuelta la primera carta.</p>}
      {mio || ganador ? (
        <div className="grid grid-cols-2 gap-2 text-center">
          {(['autor', 'pareja'] as Rol[]).map((r) => {
            const t = estado.tiempos?.[r]
            return (
              <div key={r} className={`rounded-2xl p-3 ${r === yo ? 'bg-rosa-claro/60' : 'bg-salvia-claro'}`}>
                <p className="text-xs text-suave">{nombre(r)}</p>
                <p className="font-titulo text-2xl">{t ? minutos(t.ms, true) : '…'}</p>
                <p className="text-xs text-suave">{t ? `${t.movimientos} movimientos` : 'todavía no jugó'}</p>
              </div>
            )
          })}
        </div>
      ) : (
        <Cartas caras={caras} columnas={nivel.columnas} abiertas={abiertas} encontradas={encontradas} tocar={tocarCarta} />
      )}
    </div>
  )
}

// ---- En un mismo celular: cada uno anota sus pares ----
function Juntos({ estado, turno, ganador, nombre, jugar, caras }: PropsTablero<EstadoMemory> & { caras: Cara[] }) {
  const nivel = nivelDe(estado.nivel)
  const pares = useMemo(() => estado.pares ?? [], [estado.pares])
  const encontradas = useMemo(() => new Set(pares.map((p) => p.clave)), [pares])
  const [pendiente, setPendiente] = useState<string | null>(null)
  const puntos = (r: Rol) => pares.filter((p) => p.quien === r).length
  const vistas = useMemo(() => (pendiente ? new Set([...encontradas, pendiente]) : encontradas), [encontradas, pendiente])
  const { abiertas, tocar } = useVueltas(caras, vistas, !!pendiente || !!ganador, (par) => par && setPendiente(par))

  function anotar(quien: Rol) {
    if (!pendiente) return
    sonar('enviar')
    const nuevos = [...pares, { clave: pendiente, quien }]
    setPendiente(null)
    let fin: Resultado | undefined
    if (nuevos.length === nivel.pares) {
      const a = nuevos.filter((p) => p.quien === 'autor').length
      const b = nuevos.length - a
      fin = a === b ? 'empate' : a > b ? 'autor' : 'pareja'
    }
    jugar({ estado: { ...estado, pares: nuevos }, turno, ganador: fin })
  }
  function corregir() {
    const ultimo = pares[pares.length - 1]
    if (!ultimo || ganador) return
    jugar({ estado: { ...estado, pares: [...pares.slice(0, -1), { ...ultimo, quien: otro(ultimo.quien) }] }, turno })
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        {(['autor', 'pareja'] as Rol[]).map((r) => (
          <button key={r} type="button" onClick={() => anotar(r)} disabled={!pendiente}
            className={`flex flex-col items-center rounded-2xl p-3 transition ${colorDe[r]} ${pendiente ? 'latir shadow-lg' : 'disabled:opacity-90'}`}>
            <span className="text-sm">{nombre(r)}</span>
            <span className="font-titulo text-3xl leading-tight">{puntos(r)}</span>
            {pendiente && <span className="text-xs">¡Es mío!</span>}
          </button>
        ))}
      </div>
      <p className="text-center text-sm text-suave" aria-live="polite">
        {pendiente ? '¡Par! ¿Quién lo encontró? Tocá tu marcador.' : ganador ? `Pares: ${puntos('autor')} a ${puntos('pareja')}` : 'Jueguen por turnos y cada uno anota sus pares.'}
      </p>
      <Cartas caras={caras} columnas={nivel.columnas} abiertas={abiertas} encontradas={vistas}
        dueño={(clave) => pares.find((p) => p.clave === clave)?.quien} tocar={tocar} />
      {!ganador && pares.length > 0 && !pendiente && (
        <button type="button" className="text-sm text-suave underline" onClick={corregir}>
          Me equivoqué: el último par era de {nombre(otro(pares[pares.length - 1].quien))}
        </button>
      )}
    </div>
  )
}

function Tablero(props: PropsTablero<EstadoMemory>) {
  const fotos = useLista('fotos')
  const nivel = nivelDe(props.estado.nivel)
  const caras = useMemo(() => (fotos.cargando ? null : repartir(fotos.lista, nivel.pares, props.estado.semilla)), [fotos.cargando, fotos.lista, nivel.pares, props.estado.semilla])
  if (!caras) return <p className="text-sm text-suave">Mezclando las cartas…</p>
  return props.modo === 'distancia' ? <ContraReloj {...props} caras={caras} /> : <Juntos {...props} caras={caras} />
}

function Preparar({ modo, nombre, yo, alListo }: PropsPreparar<EstadoMemory>) {
  const [nivel, setNivel] = useState<NivelId>(() => {
    try {
      return nivelDe(localStorage.getItem('rincon.memory-nivel') ?? '').id
    } catch {
      return 'facil'
    }
  })
  function empezar() {
    try {
      localStorage.setItem('rincon.memory-nivel', nivel)
    } catch {
      // nada
    }
    alListo({ estado: { nivel, semilla: Math.floor(Math.random() * 2 ** 31) }, turno: otro(yo) })
  }
  return (
    <div className="flex flex-col gap-4 rounded-2xl bg-white p-4">
      <p className="text-sm text-suave">
        {modo === 'distancia'
          ? `Los dos reciben el mismo tablero. Cada uno lo juega en su celular y gana el que tarde menos.`
          : 'Un solo tablero para los dos: jueguen por turnos y cada uno anota sus pares en su marcador. Gana el que junte más.'}
      </p>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm text-suave">Nivel</legend>
        <div className="grid grid-cols-2 gap-2">
          {NIVELES.map((n) => (
            <button key={n.id} type="button" aria-pressed={nivel === n.id} onClick={() => setNivel(n.id)}
              className={`rounded-xl border px-3 py-2 text-left ${nivel === n.id ? 'border-rosa bg-rosa-claro/60' : 'border-borde'}`}>
              <span className="block font-medium">{n.nombre}</span>
              <span className="text-xs text-suave">{n.pares * 2} cartas</span>
            </button>
          ))}
        </div>
      </fieldset>
      <button type="button" className={boton} onClick={empezar}>{modo === 'distancia' ? `Desafiar a ${nombre(otro(yo))}` : 'Empezar'}</button>
    </div>
  )
}

export const memory: DefJuego<EstadoMemory> = {
  juego: 'memory',
  nombre: 'Memory',
  lema: 'Encontrá los pares',
  modos: ['mismo'],
  Preparar,
  Tablero,
  texto: (estado, yo, modo, nombre) => {
    if (modo !== 'distancia') return `${nivelDe(estado.nivel).nombre} · ${(estado.pares ?? []).length} de ${nivelDe(estado.nivel).pares} pares`
    if (!estado.tiempos?.[yo]) return estado.tiempos?.[otro(yo)] ? `Te toca: ${nombre(otro(yo))} ya jugó` : 'Te toca jugar'
    return `Esperando a ${nombre(otro(yo))}`
  },
  // A distancia: gana el que tardó menos (se resuelve cuando jugaron los dos)
  resolver: (estado) => {
    const a = estado.tiempos?.autor
    const b = estado.tiempos?.pareja
    if (!a || !b) return undefined
    return a.ms === b.ms ? 'empate' : a.ms < b.ms ? 'autor' : 'pareja'
  },
}
