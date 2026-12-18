import { IconArrowBackUp, IconHeart } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { boton } from '../lib/estilos'
import { festejar } from '../lib/festejo'
import { sonar } from '../lib/sonidos'
import type { Rol } from '../lib/tipos'
import { DILEMAS, type NivelDilema } from './contenidos'
import { guardarAvance, leerAvance, otro, type DefJuego, type PropsPreparar, type PropsTablero } from './tipos'

// ¿Qué preferís?: diez dilemas, cada uno elige por su lado y al final ven en cuántos coincidieron.
// No tiene ganador ni suma al podio.
type Eleccion = 0 | 1
// Qué tipo de ronda: "mezcla" arranca tranqui y termina en dilemas morbosos; "hot" es solo para ellos dos
export type Locura = 'tranqui' | 'mezcla' | 'morbosas' | 'hot'
export type EstadoPreferis = { preguntas: number[]; locura?: Locura; elecciones?: Partial<Record<Rol, Eleccion[]>> }

const LOCURAS: { id: Locura; emoji: string; nombre: string; detalle: string; cuantas: Partial<Record<NivelDilema, number>> }[] = [
  { id: 'tranqui', emoji: '😌', nombre: 'Tranqui', detalle: 'Cosas de todos los días', cuantas: { 1: 7, 2: 3 } },
  { id: 'mezcla', emoji: '📈', nombre: 'De menos a más', detalle: 'Arranca tranqui y termina en dilemas morbosos', cuantas: { 1: 3, 2: 3, 3: 4 } },
  { id: 'morbosas', emoji: '😈', nombre: 'Morbosas', detalle: 'Dilemas incómodos que dan para charlar (y discutir)', cuantas: { 2: 2, 3: 8 } },
  { id: 'hot', emoji: '🔥', nombre: 'Hot', detalle: '+18. Solo para ustedes dos', cuantas: { 4: 4, 5: 6 } },
]
const ETIQUETA: Record<NivelDilema, string> = { 1: '', 2: 'Interesante 🧐', 3: 'Morbosa 😈', 4: 'Hot 🔥', 5: 'Muy hot 🌶️' }

// Diez dilemas al azar, ordenados de menos a más locos
export function armarRonda(locura: Locura): number[] {
  const def = LOCURAS.find((l) => l.id === locura) ?? LOCURAS[1]
  return ([1, 2, 3, 4, 5] as NivelDilema[]).flatMap((nivel) => {
    const ids = DILEMAS.flatMap((d, i) => (d[2] === nivel ? [i] : []))
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[ids[i], ids[j]] = [ids[j], ids[i]]
    }
    return ids.slice(0, def.cuantas[nivel] ?? 0)
  })
}

export function coincidencias(e: EstadoPreferis): number | undefined {
  const a = e.elecciones?.autor
  const b = e.elecciones?.pareja
  if (!a || !b) return undefined
  return e.preguntas.filter((_, i) => a[i] === b[i]).length
}
function frase(n: number, total: number, locura?: Locura) {
  if (locura === 'hot') {
    if (n === total) return 'Compatibles en todo. En TODO. 😏🔥'
    if (n >= total * 0.7) return 'Esto promete… 🔥'
    if (n >= total * 0.4) return 'Hay cosas para negociar 😏'
    return 'Hay mucho para probar… de a poco 😅'
  }
  if (n === total) return 'Almas gemelas. Ya está: cásense. 💍'
  if (n >= total * 0.7) return 'Muy en sintonía 💞'
  if (n >= total * 0.4) return 'Lo justo para no aburrirse 😄'
  return 'Los opuestos se atraen… ¿no? 😅'
}
const dilema = (id: number) => DILEMAS[id] ?? ['?', '?', 1]

// ---- elegir uno por uno ----
function Elegir({ estado, id, quien, titulo, entregar }: {
  estado: EstadoPreferis
  id: string
  quien: Rol
  titulo: string
  entregar: (e: Eleccion[]) => void
}) {
  const guardado = `rincon.preferis.${id}.${quien}`
  const [elegidas, setElegidas] = useState<Eleccion[]>(() => leerAvance<Eleccion[]>(guardado) ?? [])
  const i = elegidas.length
  const [a, b, nivel] = dilema(estado.preguntas[i] ?? 0)

  function elegir(e: Eleccion) {
    const nuevas = [...elegidas, e]
    sonar('toque')
    if (nuevas.length === estado.preguntas.length) {
      guardarAvance(guardado, null)
      sonar('enviar')
      entregar(nuevas)
    } else guardarAvance(guardado, nuevas)
    setElegidas(nuevas)
  }
  function volver() {
    const nuevas = elegidas.slice(0, -1)
    guardarAvance(guardado, nuevas)
    setElegidas(nuevas)
  }
  if (i >= estado.preguntas.length) return <p className="rounded-2xl bg-white p-4 text-sm text-suave">Guardando…</p>

  const opcion = 'min-h-24 w-full rounded-2xl border-2 border-borde bg-white px-4 py-5 font-titulo text-xl leading-tight transition active:scale-[0.98] active:border-rosa'
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <p className="text-sm text-suave">{titulo}</p>
        <p className="text-sm text-suave">{i + 1} de {estado.preguntas.length}</p>
      </div>
      <div className="flex gap-1" aria-hidden>
        {estado.preguntas.map((_, k) => <span key={k} className={`h-1.5 flex-1 rounded-full ${k < i ? 'bg-rosa' : 'bg-rosa-claro'}`} />)}
      </div>
      <div key={i} className="entrar flex flex-col items-stretch gap-2">
        {ETIQUETA[nivel] && <p className={`self-center rounded-full px-3 py-0.5 text-xs ${nivel >= 4 ? 'bg-rosa text-white' : nivel === 3 ? 'bg-dorado/25 text-tinta' : 'bg-salvia-claro text-salvia'}`}>{ETIQUETA[nivel]}</p>}
        <button type="button" className={opcion} onClick={() => elegir(0)}>{a}</button>
        <p className="text-center font-titulo text-suave italic">o</p>
        <button type="button" className={opcion} onClick={() => elegir(1)}>{b}</button>
      </div>
      {i > 0 && (
        <button type="button" onClick={volver} className="flex items-center justify-center gap-1 self-center p-2 text-sm text-suave">
          <IconArrowBackUp size={16} aria-hidden /> Cambiar la anterior
        </button>
      )}
    </div>
  )
}

// ---- en cuántas coincidieron ----
function Resultado({ estado, id, nombre, yo, modo }: { estado: EstadoPreferis; id: string; nombre: (r: Rol) => string; yo: Rol; modo: string }) {
  const n = coincidencias(estado) ?? 0
  const total = estado.preguntas.length
  const a = estado.elecciones?.autor ?? []
  const b = estado.elecciones?.pareja ?? []
  // En el celular de cada uno, primero lo suyo
  const [primero, segundo] = modo === 'distancia' ? [yo, otro(yo)] : (['autor', 'pareja'] as Rol[])
  const de = (r: Rol) => (r === 'autor' ? a : b)

  useEffect(() => {
    const clave = `rincon.preferis.festejo.${id}`
    if (n >= total * 0.7 && !leerAvance<boolean>(clave)) {
      guardarAvance(clave, true)
      festejar('corazones')
    }
  }, [id, n, total])

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col items-center gap-1 rounded-2xl bg-white p-5 text-center">
        <p className="font-titulo text-5xl text-rosa">{n}<span className="text-2xl text-suave">/{total}</span></p>
        <p className="font-titulo text-lg">{frase(n, total, estado.locura)}</p>
      </div>
      <ul className="flex flex-col gap-2">
        {estado.preguntas.map((p, i) => {
          const op = dilema(p)
          const igual = a[i] === b[i]
          return (
            <li key={i} className={`rounded-2xl border bg-white p-3 text-sm ${igual ? 'border-rosa/50' : 'border-borde'}`}>
              <p className="text-xs text-suave">{op[0]} <span className="italic">o</span> {op[1]}</p>
              {igual ? (
                <p className="mt-1 flex items-center gap-1.5 text-rosa"><IconHeart size={15} className="shrink-0" aria-label="Coincidieron" /> Los dos: {op[de(primero)[i]]}</p>
              ) : (
                <p className="mt-1">
                  <span className="text-suave">{nombre(primero)}:</span> {op[de(primero)[i]]} <span className="text-suave">· {nombre(segundo)}:</span> {op[de(segundo)[i]]}
                </p>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function Tablero({ estado, ganador, yo, modo, nombre, poner, id }: PropsTablero<EstadoPreferis>) {
  const el = estado.elecciones ?? {}
  const [pasado, setPasado] = useState(false) // en un mismo celular: ya le pasaron el celu al segundo
  const ambos = !!el.autor && !!el.pareja

  if (ambos) return <Resultado estado={estado} id={id} nombre={nombre} yo={yo} modo={modo} />
  if (ganador) return <p className="rounded-2xl bg-white p-4 text-sm text-suave">Esta ronda quedó sin terminar.</p>

  // ---- en un mismo celular: primero elige uno y después el otro ----
  if (modo !== 'distancia') {
    const quien: Rol = !el.autor ? 'autor' : 'pareja'
    if (quien === 'pareja' && !pasado)
      return (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-white p-5 text-center">
          <p className="font-titulo text-lg">¡Listo! Pasale el celu a {nombre('pareja')}</p>
          <p className="text-sm text-suave">Y no espíes lo que eligió 🙈</p>
          <button type="button" className={`${boton} w-full`} onClick={() => setPasado(true)}>Soy {nombre('pareja')}, ¡a elegir!</button>
        </div>
      )
    return <Elegir key={quien} estado={estado} id={id} quien={quien} titulo={`Elige ${nombre(quien)}`} entregar={(e) => poner('elecciones', e, quien)} />
  }

  // ---- a distancia ----
  if (!el[yo]) return <Elegir estado={estado} id={id} quien={yo} titulo="¿Qué preferís?" entregar={(e) => poner('elecciones', e, yo)} />
  return (
    <div className="flex flex-col gap-3">
      <p className="rounded-2xl bg-white p-4 text-sm text-suave">
        ¡Listo! Cuando {nombre(otro(yo))} elija, van a ver en cuántas coincidieron.
      </p>
      <ul className="flex flex-col gap-1 rounded-2xl bg-white p-4 text-sm">
        <li className="mb-1 text-suave">Lo que elegiste vos</li>
        {estado.preguntas.map((p, i) => <li key={i}>{dilema(p)[el[yo]![i]]}</li>)}
      </ul>
    </div>
  )
}

// ---- antes de empezar: qué tan locas ----
const GUARDADO = 'rincon.preferis-opciones'
function Preparar({ yo, modo, nombre, alListo }: PropsPreparar<EstadoPreferis>) {
  const [locura, setLocura] = useState<Locura>(() => leerAvance<Locura>(GUARDADO) ?? 'mezcla')
  function empezar() {
    guardarAvance(GUARDADO, locura)
    alListo({ estado: { preguntas: armarRonda(locura), locura }, turno: otro(yo) })
  }
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-white p-4">
      <p className="text-sm text-suave">¿Qué tipo de ronda?</p>
      <div role="radiogroup" aria-label="Tipo de ronda" className="flex flex-col gap-2">
        {LOCURAS.map((l) => (
          <button key={l.id} type="button" role="radio" aria-checked={locura === l.id} onClick={() => setLocura(l.id)}
            className={`flex items-center gap-3 rounded-2xl border-2 p-3 text-left transition-colors ${locura === l.id ? 'border-rosa bg-rosa-claro/40' : 'border-borde'}`}>
            <span className="text-2xl" aria-hidden>{l.emoji}</span>
            <span>
              <span className="block font-titulo text-lg leading-tight">{l.nombre}</span>
              <span className="block text-xs text-suave">{l.detalle}</span>
            </span>
          </button>
        ))}
      </div>
      {locura === 'hot' && (
        <p className="rounded-xl bg-rosa-claro/50 p-3 text-xs text-tinta">
          🔥 Las notificaciones no dicen de qué va la ronda, por si alguien ve la pantalla del celu.
        </p>
      )}
      <p className="text-xs text-suave">Son 10. Cada uno elige por su lado y al final ven en cuántas coincidieron. No suma al podio: acá se gana juntos.</p>
      <button type="button" className={boton} onClick={empezar}>{modo === 'distancia' ? `Jugar con ${nombre(otro(yo))}` : 'Empezar'}</button>
    </div>
  )
}

export const preferis: DefJuego<EstadoPreferis> = {
  juego: 'preferis',
  nombre: '¿Qué preferís?',
  lema: 'Diez dilemas, dos corazones',
  modos: ['mismo'],
  cooperativo: true,
  Preparar,
  Tablero,
  texto: (e, yo, modo, nombre) => {
    const el = e.elecciones ?? {}
    if (modo !== 'distancia') return !el.autor ? `Elige ${nombre('autor')}` : `Elige ${nombre('pareja')}`
    if (!el[yo]) return el[otro(yo)] ? `${nombre(otro(yo))} ya eligió. ¡Te toca!` : 'Te toca elegir'
    return `Esperando a ${nombre(otro(yo))}`
  },
  // Cuando eligieron los dos se cierra la ronda (sin ganador)
  resolver: (e) => (e.elecciones?.autor && e.elecciones?.pareja ? 'empate' : undefined),
  final: (e) => {
    const n = coincidencias(e)
    return n === undefined ? undefined : `Coincidieron en ${n} de ${e.preguntas.length}`
  },
}
