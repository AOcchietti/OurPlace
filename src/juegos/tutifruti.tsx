import { IconArrowsShuffle } from '@tabler/icons-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { boton, botonSuave, campo } from '../lib/estilos'
import { sonar } from '../lib/sonidos'
import type { Resultado, Rol } from '../lib/tipos'
import { otro, type DefJuego, type PropsPreparar, type PropsTablero } from './tipos'
import { empiezaBien, normal, validar, type Veredicto } from './validar'

export const CATEGORIAS = [
  { id: 'nombre', nombre: 'Nombre', dificil: false },
  { id: 'apellido', nombre: 'Apellido', dificil: false },
  { id: 'color', nombre: 'Color', dificil: false },
  { id: 'alimento', nombre: 'Alimento', dificil: false },
  { id: 'animal', nombre: 'Animal', dificil: false },
  { id: 'lugar', nombre: 'País o ciudad', dificil: false },
  { id: 'cosa', nombre: 'Cosa', dificil: false },
  { id: 'cuerpo', nombre: 'Parte del cuerpo', dificil: false },
  { id: 'profesion', nombre: 'Profesión', dificil: true },
  { id: 'marca', nombre: 'Marca', dificil: true },
  { id: 'auto', nombre: 'Marca de auto', dificil: true },
  { id: 'cantante', nombre: 'Cantante o banda', dificil: true },
  { id: 'actor', nombre: 'Actor o actriz', dificil: true },
  { id: 'pelicula', nombre: 'Película o serie', dificil: true },
  { id: 'cancion', nombre: 'Canción', dificil: true },
]
// Las primeras partidas guardaban las categorías por número
const VIEJAS = ['nombre', 'apellido', 'color', 'alimento', 'animal', 'alimento', 'lugar', 'cosa', 'cuerpo', 'profesion', 'marca', 'auto', 'cantante', 'actor', 'pelicula']
export const categoria = (c: string | number) => CATEGORIAS.find((x) => x.id === (typeof c === 'number' ? VIEJAS[c] : c)) ?? CATEGORIAS[6]
const CUANTAS = 7
const LETRAS = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split('')
const RULETA_MS = 3000 // lo que tarda en salir la letra no se descuenta

export type EstadoTuti = {
  letra: string
  categorias: (string | number)[] // las 7 elegidas
  segundos: number
  inicio?: Partial<Record<Rol, number>>
  respuestas?: Partial<Record<Rol, { t: number; r: string[] }>>
  // Lo que cada uno marcó como "no vale" en las respuestas del OTRO (posiciones 0 a 6)
  correcciones?: Partial<Record<Rol, number[]>>
}

export { empiezaBien }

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
        sonar('par')
        t = window.setTimeout(alTerminar, 700)
        return
      }
      setMostrada(LETRAS[Math.floor(Math.random() * LETRAS.length)])
      sonar('ruleta')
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
    sonar('basta')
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
  // Los últimos 10 segundos hacen tic
  const segundo = Math.ceil(queda / 1000)
  useEffect(() => {
    if (segundo > 0 && segundo <= 10) sonar('tic')
  }, [segundo])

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
        const v = r[i] ?? ''
        const mal = v.trim().length > 0 && !empiezaBien(v, estado.letra)
        return (
          <label key={i} className="flex flex-col gap-1">
            <span className="text-sm text-suave">{categoria(c).nombre}</span>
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
function Arrancar({ estado, texto, tiempo, empezar }: { estado: EstadoTuti; texto: string; tiempo: string; empezar: () => void }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-white p-4">
      <p className="font-titulo text-lg">{texto}</p>
      <p className="text-sm text-suave">
        {tiempo}: {estado.categorias.map((c) => categoria(c).nombre).join(', ')}. La letra se ve al arrancar.
      </p>
      <button type="button" className={boton} onClick={empezar}>¡Empezar!</button>
    </div>
  )
}

// ---- la app revisa las respuestas ----
function useRevision(estado: EstadoTuti, roles: Rol[], activo: boolean) {
  const [veredictos, setVeredictos] = useState<Partial<Record<Rol, Veredicto[]>>>({})
  const clave = JSON.stringify([roles, roles.map((r) => estado.respuestas?.[r]?.r), estado.letra])
  useEffect(() => {
    if (!activo) return
    let vigente = true
    ;(async () => {
      const res: Partial<Record<Rol, Veredicto[]>> = {}
      for (const r of roles) {
        const lista = estado.respuestas?.[r]?.r ?? []
        res[r] = await Promise.all(estado.categorias.map((c, i) => validar(lista[i] ?? '', estado.letra, categoria(c).id)))
      }
      if (vigente) setVeredictos(res)
    })()
    return () => {
      vigente = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, activo])
  return { veredictos, listo: roles.every((r) => veredictos[r]) }
}
// Las que no valen o no encontró, tachadas de entrada
const tachadasDe = (v?: Veredicto[]) => (v ?? []).flatMap((x, i) => (x.estado === 'no' || x.estado === 'duda' ? [i] : []))
const mmss = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

// ---- la tabla con las dos respuestas ----
function Tabla({ estado, nombre, marcas, tocar, tocables = [], final, veredictos = {} }: {
  estado: EstadoTuti
  nombre: (r: Rol) => string
  marcas: Record<Rol, number[]> // posiciones marcadas "no vale" de cada uno
  tocar?: (r: Rol, i: number) => void
  tocables?: Rol[] // de quién se pueden tachar respuestas
  final: boolean
  veredictos?: Partial<Record<Rol, Veredicto[]>>
}) {
  const conMarcas: EstadoTuti = { ...estado, correcciones: { autor: marcas.pareja, pareja: marcas.autor } }
  const p = puntos(conMarcas)
  const roles: Rol[] = ['autor', 'pareja']
  const nota = (r: Rol, i: number, marcada: boolean) => {
    const v = veredictos[r]?.[i]
    if (!v) return tocables.length ? <span className="text-[11px] text-suave">Revisando…</span> : null
    if (v.estado === 'no') return <span className="text-[11px] text-rosa">{v.detalle}</span>
    if (v.estado === 'sin-conexion') return <span className="text-[11px] text-suave">Sin internet para revisarla</span>
    if (v.estado === 'duda')
      return <span className="text-[11px] text-rosa">{!tocables.includes(r) ? 'La app no la encontró' : marcada ? 'No la encontré' : 'Vale (la destachaste)'}</span>
    return <span className={`line-clamp-2 text-[11px] ${marcada ? 'text-rosa' : 'text-salvia'}`}>{marcada ? 'Tachada a mano' : `✓ ${v.detalle ?? 'Existe'}`}</span>
  }
  return (
    <div className="overflow-hidden rounded-2xl bg-white">
      <div className="grid grid-cols-[0.8fr_1fr_1fr] gap-px bg-borde text-sm">
        <div className="bg-white p-2 text-xs text-suave">Letra {estado.letra}</div>
        {roles.map((r) => <div key={r} className="bg-white p-2 font-medium">{nombre(r)}</div>)}
        {estado.categorias.map((c, i) => (
          <div key={i} className="contents">
            <div className="bg-white p-2 text-xs text-suave">{categoria(c).nombre}</div>
            {roles.map((r) => {
              const palabra = estado.respuestas?.[r]?.r[i] ?? ''
              const marcada = marcas[r].includes(i)
              const empieza = empiezaBien(palabra, estado.letra)
              const contenido = (
                <>
                  <span className={`block break-words ${marcada || !empieza ? 'text-suave line-through' : ''}`}>{palabra || '—'}</span>
                  {final ? <span className={`text-xs ${p[r][i] ? 'text-salvia' : 'text-suave'}`}>+{p[r][i]}</span> : nota(r, i, marcada)}
                </>
              )
              return tocar && tocables.includes(r) && empieza && palabra ? (
                <button key={r} type="button" onClick={() => tocar(r, i)} aria-pressed={marcada}
                  className={`flex flex-col gap-0.5 p-2 text-left active:bg-rosa-claro ${marcada ? 'bg-rosa-claro/50' : 'bg-white'}`}>{contenido}</button>
              ) : (
                <div key={r} className="flex flex-col gap-0.5 bg-white p-2">{contenido}</div>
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

const COMO_PUNTUA = 'La app revisa sola cada respuesta: busca si existe y si es de esa categoría. Lo que no encuentra queda tachado; si vale igual, tocalo para destacharlo.'

function Tablero({ estado, ganador, yo, modo, nombre, jugar, turno, poner, id }: PropsTablero<EstadoTuti>) {
  const [girando, setGirando] = useState<Rol | null>(null)
  const [marcas, setMarcas] = useState({ autor: [] as number[], pareja: [] as number[] })
  const inicializadas = useRef(false)
  const resp = estado.respuestas ?? {}
  const ambos = !!resp.autor && !!resp.pareja
  const corregidas = estado.correcciones ?? {}
  const revisar = ambos && !ganador && (modo !== 'distancia' || !corregidas[yo])
  const { veredictos, listo } = useRevision(estado, ['autor', 'pareja'], revisar)

  // Cuando la app termina de revisar, las que no valen quedan tachadas de entrada
  useEffect(() => {
    if (!listo || inicializadas.current) return
    inicializadas.current = true
    setMarcas({ autor: tachadasDe(veredictos.autor), pareja: tachadasDe(veredictos.pareja) })
  }, [listo, veredictos])

  function empezar(quien: Rol) {
    poner('inicio', Date.now(), quien)
    setGirando(quien)
  }
  // Cuánto tiempo tiene cada uno:
  // - si el otro cantó ¡basta! mientras escribías, se termina ahí mismo;
  // - si el otro ya había terminado antes de que arranques, tenés el mismo tiempo que usó él.
  const usadoPor = (quien: Rol) => {
    const r = resp[quien]
    const inicio = estado.inicio?.[quien]
    return r && inicio ? r.t - inicio : undefined
  }
  const limiteDe = (quien: Rol) => {
    const inicio = estado.inicio?.[quien] ?? Date.now()
    let limite = inicio + estado.segundos * 1000 + RULETA_MS
    const delOtro = resp[otro(quien)]
    const usado = usadoPor(otro(quien))
    if (delOtro && delOtro.t > inicio) limite = Math.min(limite, delOtro.t)
    else if (usado !== undefined) limite = Math.min(limite, inicio + usado)
    return limite
  }
  const tiempoPara = (quien: Rol) => {
    const usado = usadoPor(otro(quien))
    return usado !== undefined ? `Tenés ${mmss(usado)}, lo mismo que tardó ${nombre(otro(quien))}` : `${estado.segundos / 60} minutos`
  }
  const tocarMarca = (r: Rol, i: number) => setMarcas((m) => ({ ...m, [r]: m[r].includes(i) ? m[r].filter((x) => x !== i) : [...m[r], i] }))

  // ---- en un mismo celular: primero escribe uno, después el otro, y la app corrige ----
  if (modo !== 'distancia') {
    const quien: Rol | undefined = !resp.autor ? 'autor' : !resp.pareja ? 'pareja' : undefined
    if (girando) return <Ruleta letra={estado.letra} alTerminar={() => setGirando(null)} />
    if (quien && !ganador) {
      if (!estado.inicio?.[quien])
        return <Arrancar estado={estado} empezar={() => empezar(quien)} tiempo={tiempoPara(quien)}
          texto={quien === 'autor' ? `Empieza ${nombre('autor')}` : `¡Listo! Pasale el celu a ${nombre('pareja')} (y no espíes 🙈)`} />
      return <Escribir key={quien} estado={estado} id={id} quien={quien} limite={limiteDe(quien)} entregar={(r) => poner('respuestas', { t: Date.now(), r }, quien)} />
    }
    if (ganador) {
      const m = { autor: corregidas.pareja ?? [], pareja: corregidas.autor ?? [] }
      return <Tabla estado={estado} nombre={nombre} marcas={m} final />
    }
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-suave">{listo ? COMO_PUNTUA : 'La app está revisando las respuestas…'}</p>
        <Tabla estado={estado} nombre={nombre} marcas={marcas} tocar={tocarMarca} tocables={['autor', 'pareja']} final={false} veredictos={veredictos} />
        <button type="button" className={boton} disabled={!listo} onClick={() => {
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
      return <Arrancar estado={estado} empezar={() => empezar(yo)} tiempo={tiempoPara(yo)}
        texto={suya ? `${nombre(otro(yo))} ya jugó. ¡Te toca!` : 'Tu turno de jugar'} />
    return <Escribir estado={estado} id={id} quien={yo} limite={limiteDe(yo)} entregar={(r) => poner('respuestas', { t: Date.now(), r }, yo)} />
  }
  if (!ambos)
    return (
      <div className="flex flex-col gap-3">
        <p className="rounded-2xl bg-white p-4 text-sm text-suave">
          {ganador ? 'La partida terminó.' : `¡Listo! Si ${nombre(otro(yo))} está jugando, tu ¡basta! le cortó el tiempo. Cuando termine se ve quién ganó.`}
        </p>
        {mia && (
          <div className="rounded-2xl bg-white p-4 text-sm">
            <p className="mb-2 text-suave">Tus respuestas con la {estado.letra}</p>
            {estado.categorias.map((c, i) => <p key={i}><span className="text-suave">{categoria(c).nombre}:</span> {mia.r[i] || '—'}</p>)}
          </div>
        )}
      </div>
    )
  const marcasFinales = { autor: corregidas.pareja ?? [], pareja: corregidas.autor ?? [] }
  const meCortaron = mia && suya && mia.t > suya.t && mia.t - suya.t < 4000 && (estado.inicio?.[yo] ?? 0) < suya.t
  if (ganador) return <Tabla estado={estado} nombre={nombre} marcas={marcasFinales} final />
  if (!corregidas[yo])
    return (
      <div className="flex flex-col gap-3">
        {meCortaron && <p className="text-sm text-rosa">¡{nombre(otro(yo))} cantó basta y se te cortó el tiempo!</p>}
        <p className="text-sm text-suave">{listo ? `${COMO_PUNTUA} Las tuyas las revisa ${nombre(otro(yo))}.` : 'La app está revisando las respuestas…'}</p>
        <Tabla estado={estado} nombre={nombre} final={false} veredictos={veredictos}
          marcas={{ ...marcasFinales, [otro(yo)]: marcas[otro(yo)] } as Record<Rol, number[]>}
          tocar={tocarMarca} tocables={[otro(yo)]} />
        <button type="button" className={boton} disabled={!listo} onClick={() => { sonar('enviar'); poner('correcciones', marcas[otro(yo)], yo) }}>Listo, está bien así</button>
      </div>
    )
  return (
    <div className="flex flex-col gap-3">
      <p className="rounded-2xl bg-white p-4 text-sm text-suave">Ya revisaste. Falta que {nombre(otro(yo))} confirme las tuyas para ver quién ganó.</p>
      <Tabla estado={estado} nombre={nombre} marcas={marcasFinales} final={false} />
    </div>
  )
}

// ---- elegir las 7 categorías ----
const GUARDADO = 'rincon.tuti-opciones.v2'
function Preparar({ modo, nombre, yo, alListo }: PropsPreparar<EstadoTuti>) {
  const inicial = useMemo(() => {
    try {
      const v = JSON.parse(localStorage.getItem(GUARDADO) ?? 'null') as { categorias: string[]; segundos: number } | null
      if (v && v.categorias?.length === CUANTAS && v.categorias.every((c) => CATEGORIAS.some((x) => x.id === c))) return v
    } catch {
      // nada
    }
    return { categorias: ['nombre', 'color', 'alimento', 'animal', 'lugar', 'auto', 'cantante'], segundos: 180 }
  }, [])
  const [elegidas, setElegidas] = useState<string[]>(inicial.categorias)
  const [segundos, setSegundos] = useState(inicial.segundos)
  const faltan = CUANTAS - elegidas.length

  function tocar(id: string) {
    setElegidas((l) => (l.includes(id) ? l.filter((x) => x !== id) : l.length < CUANTAS ? [...l, id] : l))
  }
  function alAzar() {
    const mezcla = (dificil: boolean) => CATEGORIAS.filter((c) => c.dificil === dificil).map((c) => c.id).sort(() => Math.random() - 0.5)
    setElegidas([...mezcla(false).slice(0, 4), ...mezcla(true).slice(0, 3)])
  }
  function empezar() {
    const categorias = CATEGORIAS.map((c) => c.id).filter((c) => elegidas.includes(c))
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
        {CATEGORIAS.map((c) => {
          const si = elegidas.includes(c.id)
          return (
            <button key={c.id} type="button" aria-pressed={si} onClick={() => tocar(c.id)} disabled={!si && !faltan}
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
        <legend className="mb-2 text-sm text-suave">Tiempo máximo</legend>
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
          ? 'La letra sale al azar entre todas las del abecedario. Cuando uno canta ¡basta!, al otro se le corta ahí mismo; si todavía no había empezado, tiene el mismo tiempo que usó el primero.'
          : `La letra sale al azar entre todas las del abecedario. Primero escribe ${nombre('autor')} y después ${nombre('pareja')}, que tiene como máximo el tiempo que tardó ${nombre('autor')}.`}
      </p>
      <p className="text-xs text-suave">
        La app corrige sola: busca cada respuesta y tacha las que no encuentra (se pueden destachar). Puntos por categoría: 20 si sos el único con una que vale, 10 si los dos tienen distintas, 5 si pusieron lo mismo.
      </p>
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
    if (!e.correcciones?.[yo]) return 'A revisar'
    return `Esperando que ${nombre(otro(yo))} revise`
  },
  // A distancia se resuelve cuando revisaron los dos (en un mismo celular lo anota el botón "Ver quién ganó")
  resolver: (e) => (e.correcciones?.autor && e.correcciones?.pareja ? ganadorDe(e) : undefined),
}
