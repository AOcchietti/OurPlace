import { IconArrowBackUp, IconCheck, IconX } from '@tabler/icons-react'
import { useState } from 'react'
import { boton } from '../lib/estilos'
import { sonar } from '../lib/sonidos'
import type { Resultado, Rol } from '../lib/tipos'
import { PREGUNTAS_CONOCES } from './contenidos'
import { alAzarVarios, guardarAvance, leerAvance, otro, type DefJuego, type PropsTablero } from './tipos'

// ¿Cuánto me conocés?: cada uno responde 8 preguntas sobre sí y después adivina lo que respondió el otro.
// Gana quien más acierta sobre el otro.
const CUANTAS = 8
type Respuestas = { mias: number[]; suyas: number[] } // mias: sobre vos · suyas: lo que adivinás del otro
export type EstadoConoces = { preguntas: number[]; respuestas?: Partial<Record<Rol, Respuestas>> }

export function aciertos(e: EstadoConoces, quien: Rol): number | undefined {
  const yo = e.respuestas?.[quien]
  const el = e.respuestas?.[otro(quien)]
  if (!yo || !el) return undefined
  return e.preguntas.filter((_, i) => yo.suyas[i] === el.mias[i]).length
}
function ganadorDe(e: EstadoConoces): Resultado | undefined {
  const a = aciertos(e, 'autor')
  const b = aciertos(e, 'pareja')
  if (a === undefined || b === undefined) return undefined
  return a === b ? 'empate' : a > b ? 'autor' : 'pareja'
}
const pregunta = (id: number) => PREGUNTAS_CONOCES[id] ?? PREGUNTAS_CONOCES[0]

// ---- responder: primero sobre vos, después sobre el otro ----
function Responder({ estado, id, quien, nombreOtro, entregar }: {
  estado: EstadoConoces
  id: string
  quien: Rol
  nombreOtro: string
  entregar: (r: Respuestas) => void
}) {
  const guardado = `rincon.conoces.${id}.${quien}`
  const [r, setR] = useState<Respuestas>(() => leerAvance<Respuestas>(guardado) ?? { mias: [], suyas: [] })
  const [pausa, setPausa] = useState(false) // la pantallita entre las dos partes
  const total = estado.preguntas.length
  const fase: 'mias' | 'suyas' = r.mias.length < total ? 'mias' : 'suyas'
  const i = fase === 'mias' ? r.mias.length : r.suyas.length
  const enPausa = pausa || (fase === 'suyas' && i === 0 && !leerAvance<boolean>(`${guardado}.siguio`))

  function elegir(op: number) {
    const nuevo = { ...r, [fase]: [...r[fase], op] }
    sonar('toque')
    if (nuevo.suyas.length === total) {
      guardarAvance(guardado, null)
      guardarAvance(`${guardado}.siguio`, null)
      sonar('enviar')
      entregar(nuevo)
    } else guardarAvance(guardado, nuevo)
    if (fase === 'mias' && nuevo.mias.length === total) setPausa(true)
    setR(nuevo)
  }
  function volver() {
    const nuevo = fase === 'suyas' && i > 0 ? { ...r, suyas: r.suyas.slice(0, -1) } : { mias: r.mias.slice(0, -1), suyas: [] }
    guardarAvance(guardado, nuevo)
    guardarAvance(`${guardado}.siguio`, null)
    setPausa(false)
    setR(nuevo)
  }

  if (r.suyas.length >= total) return <p className="rounded-2xl bg-white p-4 text-sm text-suave">Guardando…</p>
  if (enPausa)
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl bg-white p-5 text-center">
        <p className="font-titulo text-xl">¡Listo la parte sobre vos!</p>
        <p className="text-sm text-suave">Ahora, las mismas preguntas pero sobre {nombreOtro}. Adiviná qué respondió (o qué va a responder).</p>
        <button type="button" className={`${boton} w-full`} onClick={() => { guardarAvance(`${guardado}.siguio`, true); setPausa(false) }}>Adivinar lo de {nombreOtro}</button>
        <button type="button" onClick={volver} className="flex items-center gap-1 p-1 text-sm text-suave"><IconArrowBackUp size={16} aria-hidden /> Cambiar la última</button>
      </div>
    )

  const q = pregunta(estado.preguntas[i])
  const hechas = fase === 'mias' ? i : total + i
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <p className={`rounded-full px-3 py-0.5 text-xs ${fase === 'mias' ? 'bg-rosa-claro text-rosa' : 'bg-salvia-claro text-salvia'}`}>
          {fase === 'mias' ? 'Sobre vos' : `Sobre ${nombreOtro}`}
        </p>
        <p className="text-sm text-suave">{i + 1} de {total}</p>
      </div>
      <div className="flex gap-1" aria-hidden>
        {Array.from({ length: total * 2 }, (_, k) => <span key={k} className={`h-1.5 flex-1 rounded-full ${k < hechas ? (k < total ? 'bg-rosa' : 'bg-salvia') : 'bg-rosa-claro'}`} />)}
      </div>
      <div key={`${fase}-${i}`} className="entrar flex flex-col gap-2">
        <p className="py-2 text-center font-titulo text-2xl leading-tight">{fase === 'mias' ? q.vos : q.otro}</p>
        {q.opciones.map((op, k) => (
          <button key={k} type="button" onClick={() => elegir(k)}
            className="rounded-2xl border-2 border-borde bg-white px-4 py-3.5 text-left text-base transition active:scale-[0.98] active:border-rosa">
            {op}
          </button>
        ))}
      </div>
      {hechas > 0 && (
        <button type="button" onClick={volver} className="flex items-center justify-center gap-1 self-center p-2 text-sm text-suave">
          <IconArrowBackUp size={16} aria-hidden /> Cambiar la anterior
        </button>
      )}
    </div>
  )
}

// ---- quién acertó qué ----
function Final({ estado, nombre, primero }: { estado: EstadoConoces; nombre: (r: Rol) => string; primero: Rol }) {
  const lados: Rol[] = [primero, otro(primero)]
  const total = estado.preguntas.length
  const resp = estado.respuestas!
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        {lados.map((r) => (
          <div key={r} className="flex flex-col items-center rounded-2xl bg-white p-4 text-center">
            <p className="font-titulo text-4xl text-rosa">{aciertos(estado, r)}<span className="text-xl text-suave">/{total}</span></p>
            <p className="text-sm text-suave">{nombre(r) === 'Vos' ? 'acertaste vos' : `acertó ${nombre(r)}`}</p>
          </div>
        ))}
      </div>
      <ul className="flex flex-col gap-2">
        {estado.preguntas.map((p, i) => {
          const q = pregunta(p)
          return (
            <li key={i} className="flex flex-col gap-1.5 rounded-2xl border border-borde bg-white p-3 text-sm">
              <p className="text-xs text-suave">{q.otro}</p>
              {lados.map((sobre) => {
                const dijo = resp[sobre]!.mias[i]
                const adivino = resp[otro(sobre)]!.suyas[i]
                const bien = dijo === adivino
                return (
                  <p key={sobre} className="flex items-start gap-1.5">
                    {bien ? <IconCheck size={16} className="mt-0.5 shrink-0 text-salvia" aria-label="Acertó" /> : <IconX size={16} className="mt-0.5 shrink-0 text-rosa" aria-label="No acertó" />}
                    <span>
                      <span className="text-suave">{nombre(sobre)}:</span> {q.opciones[dijo]}
                      {!bien && <span className="text-suave"> · {nombre(otro(sobre)) === 'Vos' ? 'creíste' : `${nombre(otro(sobre))} creyó`} {q.opciones[adivino]}</span>}
                    </span>
                  </p>
                )
              })}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function Tablero({ estado, ganador, yo, modo, nombre, poner, id }: PropsTablero<EstadoConoces>) {
  const resp = estado.respuestas ?? {}
  const [pasado, setPasado] = useState(false)
  const ambos = !!resp.autor && !!resp.pareja

  if (ambos) return <Final estado={estado} nombre={nombre} primero={modo === 'distancia' ? yo : 'autor'} />
  if (ganador) return <p className="rounded-2xl bg-white p-4 text-sm text-suave">Esta partida quedó sin terminar.</p>

  // ---- en un mismo celular: primero uno (sobre sí y sobre el otro) y después el otro ----
  if (modo !== 'distancia') {
    const quien: Rol = !resp.autor ? 'autor' : 'pareja'
    if (quien === 'pareja' && !pasado)
      return (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-white p-5 text-center">
          <p className="font-titulo text-lg">¡Listo! Pasale el celu a {nombre('pareja')}</p>
          <p className="text-sm text-suave">Y sin espiar lo que respondiste 🙈</p>
          <button type="button" className={`${boton} w-full`} onClick={() => setPasado(true)}>Soy {nombre('pareja')}, ¡a responder!</button>
        </div>
      )
    return <Responder key={quien} estado={estado} id={id} quien={quien} nombreOtro={nombre(otro(quien))} entregar={(r) => poner('respuestas', r, quien)} />
  }

  // ---- a distancia ----
  if (!resp[yo]) return <Responder estado={estado} id={id} quien={yo} nombreOtro={nombre(otro(yo))} entregar={(r) => poner('respuestas', r, yo)} />
  return (
    <p className="rounded-2xl bg-white p-4 text-sm text-suave">
      ¡Listo! Cuando {nombre(otro(yo))} responda, se ve quién conoce más a quién. 👀
    </p>
  )
}

export const conoces: DefJuego<EstadoConoces> = {
  juego: 'conoces',
  nombre: '¿Cuánto me conocés?',
  lema: 'A ver quién conoce más al otro',
  modos: ['mismo'],
  inicial: (yo) => ({ estado: { preguntas: alAzarVarios(PREGUNTAS_CONOCES.length, CUANTAS) }, turno: otro(yo) }),
  Tablero,
  texto: (e, yo, modo, nombre) => {
    const r = e.respuestas ?? {}
    if (modo !== 'distancia') return !r.autor ? `Responde ${nombre('autor')}` : `Responde ${nombre('pareja')}`
    if (!r[yo]) return r[otro(yo)] ? `${nombre(otro(yo))} ya respondió. ¡Te toca!` : 'Te toca responder'
    return `Esperando a ${nombre(otro(yo))}`
  },
  resolver: ganadorDe,
  final: (_e, g, yo, modo, nombre) => {
    if (g === 'empate') return 'Empate: se conocen igual de bien 💞'
    if (g === 'anulada') return undefined
    if (modo === 'distancia') return g === yo ? '¡Ganaste! Conocés más de lo que pensabas 🧠' : `${nombre(g)} te conoce mejor 😏`
    return `¡${nombre(g)} conoce mejor a ${nombre(otro(g))}! 🏆`
  },
}
