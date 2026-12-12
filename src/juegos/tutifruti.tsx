import { IconArrowsShuffle } from '@tabler/icons-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { boton, botonSuave, campo } from '../lib/estilos'
import type { Resultado, Rol } from '../lib/tipos'
import { otro, type DefJuego, type PropsPreparar, type PropsTablero } from './tipos'

export const CATEGORIAS = [
  { nombre: 'Nombre', dificil: false },
  { nombre: 'Apellido', dificil: false },
  { nombre: 'Color', dificil: false },
  { nombre: 'Comida', dificil: false },
  { nombre: 'Animal', dificil: false },
  { nombre: 'Fruta o verdura', dificil: false },
  { nombre: 'País o ciudad', dificil: false },
  { nombre: 'Cosa', dificil: false },
  { nombre: 'Parte del cuerpo', dificil: false },
  { nombre: 'Profesión', dificil: true },
  { nombre: 'Marca', dificil: true },
  { nombre: 'Marca de auto', dificil: true },
  { nombre: 'Cantante o banda', dificil: true },
  { nombre: 'Actor o actriz', dificil: true },
  { nombre: 'Película o serie', dificil: true },
]
const CUANTAS = 7
// Sin Ñ, K, Q, W, X, Y ni Z: con esas no hay quien llene siete casilleros
const LETRAS = 'ABCDEFGHIJLMNOPRSTUV'.split('')
const BASTA_MS = 15000 // si te cantan basta mientras escribís, te quedan 15 segundos
const RULETA_MS = 3000 // lo que tarda en salir la letra no se descuenta

export type EstadoTuti = {
  letra: string
  categorias: number[] // las 7 elegidas (posiciones en CATEGORIAS)
  segundos: number
  inicio?: Partial<Record<Rol, number>>
  respuestas?: Partial<Record<Rol, { t: number; r: string[] }>>
  // Lo que cada uno marcó como "no vale" en las respuestas del OTRO (posiciones 0 a 6)
  correcciones?: Partial<Record<Rol, number[]>>
}

const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' ')
export const empiezaBien = (palabra: string, letra: string) => {
  const n = normal(palabra)
  return n.length >= 2 && n[0] === normal(letra)
}

// 20 si sos el único con una respuesta que vale, 10 si los dos tienen distintas, 5 si pusieron lo mismo
export function puntos(e: EstadoTuti): Record<Rol, number[]> {
  const palabra = (r: Rol, i: number) => e.respuestas?.[r]?.r[i] ?? ''
  const vale = (r: Rol, i: number) => empiezaBien(palabra(r, i), e.letra) && !(e.correcciones?.[otro(r)] ?? []).includes(i)
  const de = (r: Rol) =>
    e.categorias.map((_, i) => {
      if (!vale(r, i)) return 0
      if (!vale(otro(r), i)) return 20
      return normal(palabra(r, i)) === normal(palabra(otro(r), i)) ? 5 : 10
    })
  return { autor: de('autor'), pareja: de('pareja') }
}
const suma = (l: number[]) => l.reduce((a, b) => a + b, 0)
function ganadorDe(e: EstadoTuti): Resultado {
  const p = puntos(e)
  const a = suma(p.autor)
  const b = suma(p.pareja)
  return a === b ? 'empate' : a > b ? 'autor' : 'pareja'
}

// ---- la letra sale girando ----
function Ruleta({ letra, alTerminar }: { letra: string; alTerminar: () => void }) {
  const [mostrada, setMostrada] = useState(LETRAS[0])
  const [quieta, setQuieta] = useState(false)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setMostrada(letra)
      setQuieta(true)
      const t = setTimeout(alTerminar, 400)
      return () => clearTimeout(t)
    }
    let espera = 45
    let t = 0
    const girar = () => {
      if (espera > 260) {
        setMostrada(letra)
        setQuieta(true)
        t = window.setTimeout(alTerminar, 700)
        return
      }
      setMostrada(LETRAS[Math.floor(Math.random() * LETRAS.length)])
      espera *= 1.13
      t = window.setTimeout(girar, espera)
    }
    girar()
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [letra])
  return (
    <div className="flex flex-col items-center gap-2 py-6" aria-live="polite">
      <p className="text-sm text-suave">{quieta ? '¡La letra es…!' : 'Girando…'}</p>
      <span className={`flex size-28 items-center justify-center rounded-full bg-rosa font-titulo text-6xl text-white shadow-lg ${quieta ? 'pop' : ''}`}>
        {mostrada}
      </span>
    </div>
  )
}

// ---- escribir las respuestas, contra reloj ----
function Escribir({ estado, id, quien, limite, aviso, entregar }: {
  estado: EstadoTuti
  id: string
  quien: Rol
  limite: number // hora (ms) en que se termina el tiempo
  aviso?: string
  entregar: (r: string[]) => void
}) {
  const guardado = `rincon.tuti.${id}.${quien}`
  const [r, setR] = useState<string[]>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(guardado) ?? 'null')
      if (Array.isArray(v)) return v
    } catch {
      // nada
    }
    return estado.categorias.map(() => '')
  })
  const [ahora, setAhora] = useState(() => Date.now())
  const enviado = useRef(false)
  const queda = limite - ahora
  const completo = r.every((x) => x.trim())

  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 250)
    return () => clearInterval(t)
  }, [])
  function mandar() {
    if (enviado.current) return
    enviado.current = true
    try {
      localStorage.removeItem(guardado)
    } catch {
      // nada
    }
    entregar(r.map((x) => x.trim()))
  }
  useEffect(() => {
    if (queda <= 0) mandar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queda <= 0])

  function escribir(i: number, valor: string) {
    const nuevas = r.map((x, k) => (k === i ? valor : x))
    setR(nuevas)
    try {
      localStorage.setItem(guardado, JSON.stringify(nuevas))
    } catch {
      // nada
    }
  }

  const s = Math.max(0, Math.ceil(queda / 1000))
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-2">
        <span className="flex size-14 items-center justify-center rounded-full bg-rosa font-titulo text-3xl text-white" aria-label={`Letra ${estado.letra}`}>{estado.letra}</span>
        <span className={`font-mono text-3xl tabular-nums ${s <= 15 ? 'text-rosa' : ''}`} aria-label={`Quedan ${s} segundos`}>
          {Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}
        </span>
      </div>
      {aviso && <p role="alert" className="pop rounded-xl bg-rosa p-2 text-center text-sm text-white">{aviso}</p>}
      {estado.categorias.map((c, i) => {
        const v = r[i]
        const mal = v.trim().length > 0 && !empiezaBien(v, estado.letra)
        return (
          <label key={c} className="flex flex-col gap-1">
            <span className="text-sm text-suave">{CATEGORIAS[c].nombre}</span>
            <input className={`${campo} ${mal ? 'border-rosa' : ''}`} value={v} onChange={(e) => escribir(i, e.target.value)}
              autoCapitalize="words" autoComplete="off" spellCheck={false} placeholder={`${estado.letra}…`} />
            {mal && <span className="text-xs text-rosa">Tiene que empezar con {estado.letra}</span>}
          </label>
        )
      })}
      <button type="button" className={boton} disabled={!completo} onClick={mandar}>{completo ? '¡Basta!' : `Te faltan ${r.filter((x) => !x.trim()).length}`}</button>
      <button type="button" className="text-sm text-suave underline" onClick={() => confirm('¿Entregar así, con lo que tenés?') && mandar()}>Entregar así</button>
    </div>
  )
}

// ---- antes de arrancar: sin ver la letra ----
function Arrancar({ estado, texto, empezar }: { estado: EstadoTuti; texto: string; empezar: () => void }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-white p-4">
      <p className="font-titulo text-lg">{texto}</p>
      <p className="text-sm text-suave">
        {estado.segundos / 60} minutos para completar: {estado.categorias.map((c) => CATEGORIAS[c].nombre).join(', ')}. La letra se ve al arrancar.
      </p>
      <button type="button" className={boton} onClick={empezar}>¡Empezar!</button>
    </div>
  )
}

// ---- la tabla con las dos respuestas ----
function Tabla({ estado, nombre, marcas, tocar, tocables = [], final }: {
  estado: EstadoTuti
  nombre: (r: Rol) => string
  marcas: Record<Rol, number[]> // posiciones marcadas "no vale" de cada uno
  tocar?: (r: Rol, i: number) => void
  tocables?: Rol[] // de quién se pueden tachar respuestas
  final: boolean
}) {
  const conMarcas: EstadoTuti = { ...estado, correcciones: { autor: marcas.pareja, pareja: marcas.autor } }
  const p = puntos(conMarcas)
  const roles: Rol[] = ['autor', 'pareja']
  return (
    <div className="overflow-hidden rounded-2xl bg-white">
      <div className="grid grid-cols-[1fr_1fr_1fr] gap-px bg-borde text-sm">
        <div className="bg-white p-2 text-xs text-suave">Letra {estado.letra}</div>
        {roles.map((r) => <div key={r} className="bg-white p-2 font-medium">{nombre(r)}</div>)}
        {estado.categorias.map((c, i) => (
          <div key={c} className="contents">
            <div className="bg-white p-2 text-xs text-suave">{CATEGORIAS[c].nombre}</div>
            {roles.map((r) => {
              const palabra = estado.respuestas?.[r]?.r[i] ?? ''
              const marcada = marcas[r].includes(i)
              const empieza = empiezaBien(palabra, estado.letra)
              const contenido = (
                <>
                  <span className={`block break-words ${marcada || !empieza ? 'text-suave line-through' : ''}`}>{palabra || '—'}</span>
                  {final ? (
                    <span className={`text-xs ${p[r][i] ? 'text-salvia' : 'text-suave'}`}>+{p[r][i]}</span>
                  ) : marcada ? (
                    <span className="text-xs text-rosa">No vale</span>
                  ) : null}
                </>
              )
              return tocar && tocables.includes(r) && empieza && palabra ? (
                <button key={r} type="button" onClick={() => tocar(r, i)} aria-pressed={marcada}
                  className={`bg-white p-2 text-left active:bg-rosa-claro ${marcada ? 'bg-rosa-claro/50' : ''}`}>{contenido}</button>
              ) : (
                <div key={r} className="bg-white p-2">{contenido}</div>
              )
            })}
          </div>
        ))}
        {final && (
          <>
            <div className="bg-rosa-claro/60 p-2 font-medium">Total</div>
            {roles.map((r) => <div key={r} className="bg-rosa-claro/60 p-2 font-titulo text-xl">{suma(p[r])}</div>)}
          </>
        )}
      </div>
    </div>
  )
}

function Tablero({ estado, ganador, yo, modo, nombre, jugar, turno, poner, id }: PropsTablero<EstadoTuti>) {
  const [girando, setGirando] = useState<Rol | null>(null)
  const sinMarcas = { autor: [] as number[], pareja: [] as number[] }
  const [marcas, setMarcas] = useState(sinMarcas)
  const resp = estado.respuestas ?? {}
  const ambos = !!resp.autor && !!resp.pareja

  function empezar(quien: Rol) {
    poner('inicio', Date.now(), quien)
    setGirando(quien)
  }
  const limiteDe = (quien: Rol) => {
    const inicio = estado.inicio?.[quien] ?? Date.now()
    let limite = inicio + estado.segundos * 1000 + RULETA_MS
    const delOtro = resp[otro(quien)]
    // ¡Basta! solo corta si te lo cantaron mientras estabas escribiendo
    if (modo === 'distancia' && delOtro && delOtro.t > inicio) limite = Math.min(limite, delOtro.t + BASTA_MS)
    return limite
  }
  const bastaPara = (quien: Rol) => {
    const delOtro = resp[otro(quien)]
    const inicio = estado.inicio?.[quien]
    return modo === 'distancia' && delOtro && inicio && delOtro.t > inicio ? `¡${nombre(otro(quien))} cantó basta! Te quedan unos segundos.` : undefined
  }
  const final = !!ganador && ganador !== 'anulada'
  const tocarMarca = (r: Rol, i: number) => setMarcas((m) => ({ ...m, [r]: m[r].includes(i) ? m[r].filter((x) => x !== i) : [...m[r], i] }))

  // ---- en un mismo celular: primero escribe uno, después el otro, y corrigen juntos ----
  if (modo !== 'distancia') {
    const quien: Rol | undefined = !resp.autor ? 'autor' : !resp.pareja ? 'pareja' : undefined
    if (girando) return <Ruleta letra={estado.letra} alTerminar={() => setGirando(null)} />
    if (quien && !ganador) {
      if (!estado.inicio?.[quien])
        return <Arrancar estado={estado} empezar={() => empezar(quien)}
          texto={quien === 'autor' ? `Empieza ${nombre('autor')}` : `¡Listo! Pasale el celu a ${nombre('pareja')} (y no espíes 🙈)`} />
      return <Escribir key={quien} estado={estado} id={id} quien={quien} limite={limiteDe(quien)} entregar={(r) => poner('respuestas', { t: Date.now(), r }, quien)} />
    }
    if (final || ganador) {
      const m = { autor: estado.correcciones?.pareja ?? [], pareja: estado.correcciones?.autor ?? [] }
      return <Tabla estado={estado} nombre={nombre} marcas={m} final />
    }
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-suave">Corrijan juntos: tocá una respuesta que no valga (inventada, mal escrita…) para tacharla.</p>
        <Tabla estado={estado} nombre={nombre} marcas={marcas} tocar={tocarMarca} tocables={['autor', 'pareja']} final={false} />
        <button type="button" className={boton} onClick={() => {
          const e = { ...estado, correcciones: { autor: marcas.pareja, pareja: marcas.autor } }
          jugar({ estado: e, turno, ganador: ganadorDe(e) })
        }}>Ver quién ganó</button>
      </div>
    )
  }

  // ---- a distancia ----
  if (girando) return <Ruleta letra={estado.letra} alTerminar={() => setGirando(null)} />
  const mia = resp[yo]
  const suya = resp[otro(yo)]
  if (!mia && !ganador) {
    if (!estado.inicio?.[yo])
      return <Arrancar estado={estado} empezar={() => empezar(yo)}
        texto={suya ? `${nombre(otro(yo))} ya jugó. Te toca: tenés tu tiempo completo.` : 'Tu turno de jugar'} />
    return <Escribir estado={estado} id={id} quien={yo} limite={limiteDe(yo)} aviso={bastaPara(yo)} entregar={(r) => poner('respuestas', { t: Date.now(), r }, yo)} />
  }
  if (!ambos)
    return (
      <div className="flex flex-col gap-3">
        <p className="rounded-2xl bg-white p-4 text-sm text-suave">
          {ganador ? 'La partida terminó.' : `¡Listo! Cuando ${nombre(otro(yo))} termine, corrigen y se ve quién ganó.`}
        </p>
        {mia && (
          <div className="rounded-2xl bg-white p-4 text-sm">
            <p className="mb-2 text-suave">Tus respuestas con la {estado.letra}</p>
            {estado.categorias.map((c, i) => <p key={c}><span className="text-suave">{CATEGORIAS[c].nombre}:</span> {mia.r[i] || '—'}</p>)}
          </div>
        )}
      </div>
    )
  const corregidas = estado.correcciones ?? {}
  const marcasFinales = { autor: corregidas.pareja ?? [], pareja: corregidas.autor ?? [] }
  if (final || ganador) return <Tabla estado={estado} nombre={nombre} marcas={marcasFinales} final />
  if (!corregidas[yo])
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-suave">Corregí las de {nombre(otro(yo))}: tocá las que no valgan (inventadas, mal escritas…) para tacharlas.</p>
        <Tabla estado={estado} nombre={nombre} final={false}
          marcas={{ ...marcasFinales, [otro(yo)]: marcas[otro(yo)] } as Record<Rol, number[]>}
          tocar={tocarMarca} tocables={[otro(yo)]} />
        <button type="button" className={boton} onClick={() => poner('correcciones', marcas[otro(yo)], yo)}>Listo, ya corregí</button>
      </div>
    )
  return (
    <div className="flex flex-col gap-3">
      <p className="rounded-2xl bg-white p-4 text-sm text-suave">Ya corregiste. Falta que {nombre(otro(yo))} corrija las tuyas para ver quién ganó.</p>
      <Tabla estado={estado} nombre={nombre} marcas={marcasFinales} final={false} />
    </div>
  )
}

// ---- elegir las 7 categorías ----
const GUARDADO = 'rincon.tuti-opciones'
function Preparar({ modo, nombre, yo, alListo }: PropsPreparar<EstadoTuti>) {
  const inicial = useMemo(() => {
    try {
      const v = JSON.parse(localStorage.getItem(GUARDADO) ?? 'null') as { categorias: number[]; segundos: number } | null
      if (v && v.categorias?.length === CUANTAS) return v
    } catch {
      // nada
    }
    return { categorias: [0, 2, 3, 4, 6, 11, 12], segundos: 180 }
  }, [])
  const [elegidas, setElegidas] = useState<number[]>(inicial.categorias)
  const [segundos, setSegundos] = useState(inicial.segundos)
  const faltan = CUANTAS - elegidas.length

  function tocar(i: number) {
    setElegidas((l) => (l.includes(i) ? l.filter((x) => x !== i) : l.length < CUANTAS ? [...l, i] : l))
  }
  function alAzar() {
    const faciles = CATEGORIAS.map((c, i) => (c.dificil ? -1 : i)).filter((i) => i >= 0).sort(() => Math.random() - 0.5)
    const dificiles = CATEGORIAS.map((c, i) => (c.dificil ? i : -1)).filter((i) => i >= 0).sort(() => Math.random() - 0.5)
    setElegidas([...faciles.slice(0, 4), ...dificiles.slice(0, 3)])
  }
  function empezar() {
    const categorias = [...elegidas].sort((a, b) => a - b)
    try {
      localStorage.setItem(GUARDADO, JSON.stringify({ categorias, segundos }))
    } catch {
      // nada
    }
    alListo({ estado: { letra: LETRAS[Math.floor(Math.random() * LETRAS.length)], categorias, segundos }, turno: otro(yo) })
  }

  return (
    <div className="flex flex-col gap-4 rounded-2xl bg-white p-4">
      <div className="flex items-baseline justify-between">
        <p className="text-sm text-suave">Elegí {CUANTAS} categorías</p>
        <p className={`text-sm ${faltan ? 'text-rosa' : 'text-salvia'}`}>{faltan ? `Faltan ${faltan}` : '¡Listo!'}</p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {CATEGORIAS.map((c, i) => {
          const si = elegidas.includes(i)
          return (
            <button key={c.nombre} type="button" aria-pressed={si} onClick={() => tocar(i)} disabled={!si && !faltan}
              className={`rounded-full border px-3 py-1.5 text-sm transition-colors disabled:opacity-40 ${si ? 'border-rosa bg-rosa text-white' : 'border-borde bg-white'}`}>
              {c.nombre}
              {c.dificil && <span className={`ml-1 text-[10px] ${si ? 'text-white/80' : 'text-dorado'}`}>★</span>}
            </button>
          )
        })}
      </div>
      <p className="-mt-2 text-xs text-suave">★ más difíciles</p>
      <button type="button" className={`${botonSuave} flex items-center justify-center gap-1`} onClick={alAzar}>
        <IconArrowsShuffle size={16} aria-hidden /> Elegir al azar
      </button>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm text-suave">Tiempo para cada uno</legend>
        <div className="flex rounded-full bg-rosa-claro/70 p-1">
          {[120, 180, 300].map((s) => (
            <button key={s} type="button" aria-pressed={segundos === s} onClick={() => setSegundos(s)}
              className={`flex-1 rounded-full py-2 text-sm transition-colors ${segundos === s ? 'bg-white text-rosa shadow-sm' : 'text-suave'}`}>
              {s / 60} min
            </button>
          ))}
        </div>
      </fieldset>
      <p className="text-xs text-suave">
        {modo === 'distancia'
          ? 'La letra sale al azar. Cada uno juega en su celular; si te cantan ¡basta! mientras escribís, te quedan 15 segundos. Después cada uno corrige las del otro.'
          : `La letra sale al azar. Primero escribe ${nombre('autor')}, después ${nombre('pareja')}, y corrigen juntos.`}
      </p>
      <p className="text-xs text-suave">Puntos: 20 si sos el único con una que vale, 10 si los dos tienen distintas, 5 si pusieron lo mismo.</p>
      <button type="button" className={boton} disabled={!!faltan} onClick={empezar}>{modo === 'distancia' ? `Desafiar a ${nombre(otro(yo))}` : 'Empezar'}</button>
    </div>
  )
}

export const tutifruti: DefJuego<EstadoTuti> = {
  juego: 'tutifruti',
  nombre: 'Tutifruti',
  lema: 'Una letra, siete casilleros',
  modos: ['mismo'],
  Preparar,
  Tablero,
  texto: (e, yo, modo, nombre) => {
    const r = e.respuestas ?? {}
    if (modo !== 'distancia') return !r.autor ? `Le toca a ${nombre('autor')}` : !r.pareja ? `Le toca a ${nombre('pareja')}` : 'A corregir'
    if (!r[yo]) return e.inicio?.[yo] ? `Letra ${e.letra}` : 'Te toca jugar'
    if (!r[otro(yo)]) return `Esperando a ${nombre(otro(yo))}`
    if (!e.correcciones?.[yo]) return 'Hora de corregir'
    return `Esperando que ${nombre(otro(yo))} corrija`
  },
  // A distancia se resuelve cuando corrigieron los dos (en un mismo celular lo anota el botón "Ver quién ganó")
  resolver: (e) => (e.correcciones?.autor && e.correcciones?.pareja ? ganadorDe(e) : undefined),
}
