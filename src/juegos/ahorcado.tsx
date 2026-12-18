import { IconEye, IconEyeOff } from '@tabler/icons-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { boton, botonSuave, campo } from '../lib/estilos'
import { sonar } from '../lib/sonidos'
import type { Resultado, Rol } from '../lib/tipos'
import { PALABRAS } from './contenidos'
import { otro, type DefJuego, type PropsPreparar, type PropsTablero } from './tipos'

// Ahorcado: uno pone la palabra y el otro la adivina letra por letra.
// En vez del muñequito hay una flor: cada error es un pétalo menos ("me quiere, no me quiere").
// El que adivina es siempre el del turno; el que puso la palabra, el otro.
export const MAX = 6
export type EstadoAhorcado = { palabra: string; pista?: string; letras: string[]; intentos?: string[]; adivina?: Rol }

// Mayúsculas y sin tildes, pero la Ñ queda como Ñ
export const normal = (s: string) =>
  s.toUpperCase().replace(/Ñ/g, '\u0001').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u0001/g, 'Ñ')
const letrasDe = (palabra: string) => new Set(normal(palabra).replace(/[^A-ZÑ]/g, '').split(''))

export function errores(e: EstadoAhorcado) {
  const hay = letrasDe(e.palabra)
  return e.letras.filter((l) => !hay.has(l)).length + (e.intentos ?? []).filter((w) => normal(w) !== normal(e.palabra)).length
}
export function adivinada(e: EstadoAhorcado) {
  const hay = letrasDe(e.palabra)
  return [...hay].every((l) => e.letras.includes(l)) || (e.intentos ?? []).some((w) => normal(w) === normal(e.palabra))
}
function resultado(e: EstadoAhorcado, adivina: Rol): Resultado | undefined {
  if (adivinada(e)) return adivina
  if (errores(e) >= MAX) return otro(adivina)
  return undefined
}
// Solo letras (con tildes y ñ) y espacios
export function limpiar(texto: string): string | null {
  const t = texto.trim().replace(/\s+/g, ' ')
  if (!/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]+$/.test(t)) return null
  return t.toUpperCase()
}

// ---- la flor ----
function Flor({ petalos }: { petalos: number }) {
  const antes = useRef(petalos)
  const [cayendo, setCayendo] = useState<number[]>([])
  useEffect(() => {
    if (petalos < antes.current) {
      const nuevos = Array.from({ length: antes.current - petalos }, (_, k) => petalos + k)
      setCayendo((c) => [...c, ...nuevos])
      window.setTimeout(() => setCayendo((c) => c.filter((x) => !nuevos.includes(x))), 1300)
    }
    antes.current = petalos
  }, [petalos])

  return (
    <svg viewBox="0 0 120 150" className="mx-auto h-40 w-32 overflow-visible" role="img" aria-label={`Le quedan ${petalos} de ${MAX} pétalos`}>
      <path d="M60 64 C 57 95, 63 120, 60 148" stroke="#45603f" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M60 112 C 74 99, 90 103, 95 95 C 84 90, 67 95, 60 112 Z" fill="#45603f" opacity=".85" />
      <path d="M60 128 C 46 117, 31 121, 26 113 C 38 108, 53 113, 60 128 Z" fill="#45603f" opacity=".65" />
      {Array.from({ length: MAX }, (_, i) => {
        const cae = cayendo.includes(i)
        if (i >= petalos && !cae) return null
        return (
          <g key={i} className={cae ? 'petalo-cae' : undefined}>
            <ellipse cx="60" cy="22" rx="12" ry="21" transform={`rotate(${i * 60} 60 46)`} fill={i % 2 ? '#c75b7a' : '#a8465f'} />
          </g>
        )
      })}
      <circle cx="60" cy="46" r="13" fill="#d9a441" />
      {petalos === 0 && <text x="60" y="51" textAnchor="middle" fontSize="13" aria-hidden>🥀</text>}
    </svg>
  )
}

const FILAS = ['QWERTYUIOP', 'ASDFGHJKLÑ', 'ZXCVBNM']

function Tablero({ estado, turno, ganador, yo, puedoJugar, modo, nombre, jugar }: PropsTablero<EstadoAhorcado>) {
  const adivina = estado.adivina ?? turno
  const soyQuienAdivina = yo === adivina
  const err = errores(estado)
  const fin = !!ganador
  const hay = letrasDe(estado.palabra)
  const [arriesgo, setArriesgo] = useState('')
  const [abierto, setAbierto] = useState(false)

  function mandar(e: EstadoAhorcado, bien: boolean) {
    sonar(bien ? 'par' : 'error')
    const g = resultado(e, adivina)
    if (g && g !== adivina && modo !== 'distancia') sonar('derrota') // a distancia lo hace la mesa
    jugar({ estado: e, turno, ganador: g })
  }
  function probar(l: string) {
    if (!puedoJugar || fin || estado.letras.includes(l)) return
    mandar({ ...estado, letras: [...estado.letras, l] }, hay.has(l))
  }
  function arriesgar(ev: FormEvent) {
    ev.preventDefault()
    const w = limpiar(arriesgo)
    if (!w || !puedoJugar || fin) return
    setArriesgo('')
    setAbierto(false)
    mandar({ ...estado, intentos: [...(estado.intentos ?? []), w] }, normal(w) === normal(estado.palabra))
  }

  const ganoQuienAdivina = ganador === adivina
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-2xl bg-white p-4">
        <Flor petalos={Math.max(0, MAX - err)} />
        {fin && ganador !== 'anulada' && (
          <p className="pop text-center font-titulo text-lg">{ganoQuienAdivina ? '¡Me quiere! 🌼' : 'No me quiere… 🥀'}</p>
        )}
        {estado.pista && <p className="mt-1 text-center text-sm text-suave">Pista: {estado.pista}</p>}
        {/* La palabra: cada palabra junta, para que no se corte al medio */}
        <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-2" aria-label="La palabra">
          {estado.palabra.split(' ').map((w, k) => (
            <span key={k} className="flex gap-1">
              {w.split('').map((c, j) => {
                const vista = estado.letras.includes(normal(c)) || (fin && adivinada(estado))
                const mostrar = vista || fin || !soyQuienAdivina
                return (
                  <span key={j} className={`flex h-10 w-7 items-end justify-center border-b-2 pb-0.5 font-titulo text-2xl ${vista ? 'border-tinta text-tinta' : 'border-suave text-suave/60'}`}>
                    {mostrar ? c : '\u00a0'}
                  </span>
                )
              })}
            </span>
          ))}
        </div>
        <p className="mt-3 text-center text-xs text-suave">
          {!soyQuienAdivina && !fin ? `${nombre(adivina)} va adivinando tu palabra. ` : ''}
          {err} {err === 1 ? 'error' : 'errores'} de {MAX}
          {estado.intentos?.length ? ` · arriesgó: ${estado.intentos.join(', ')}` : ''}
        </p>
      </div>

      {/* Teclado */}
      <div className="flex flex-col gap-1.5" aria-label="Letras">
        {FILAS.map((fila) => (
          <div key={fila} className="flex justify-center gap-1">
            {fila.split('').map((l) => {
              const usada = estado.letras.includes(l)
              const color = !usada ? 'bg-white border border-borde text-tinta' : hay.has(l) ? 'bg-salvia text-white' : 'bg-borde text-suave line-through'
              return (
                <button key={l} type="button" onClick={() => probar(l)} disabled={usada || !puedoJugar || fin || !soyQuienAdivina}
                  aria-label={usada ? `${l}, ya probada` : l}
                  className={`h-11 max-w-10 flex-1 rounded-lg text-base transition active:scale-90 disabled:active:scale-100 ${color} ${!usada && (!puedoJugar || !soyQuienAdivina) ? 'opacity-50' : ''}`}>
                  {l}
                </button>
              )
            })}
          </div>
        ))}
      </div>

      {soyQuienAdivina && !fin && puedoJugar && (abierto ? (
        <form onSubmit={arriesgar} className="flex gap-2">
          <input className={campo} value={arriesgo} onChange={(e) => setArriesgo(e.target.value)} maxLength={30} autoFocus
            placeholder="La palabra entera" aria-label="Arriesgar la palabra" autoCapitalize="characters" autoCorrect="off" />
          <button className={`${boton} shrink-0`} disabled={!limpiar(arriesgo)}>Arriesgar</button>
        </form>
      ) : (
        <button type="button" className={`${botonSuave} self-center`} onClick={() => setAbierto(true)}>¿Ya la sabés? Arriesgá (si le errás, perdés un pétalo)</button>
      ))}
    </div>
  )
}

// ---- antes de empezar: la palabra (o, contra la compu, el tema) ----
function Preparar({ yo, modo, nombre, alListo }: PropsPreparar<EstadoAhorcado>) {
  const [palabra, setPalabra] = useState('')
  const [pista, setPista] = useState('')
  const [ver, setVer] = useState(false)
  const [aviso, setAviso] = useState('')

  if (modo === 'compu') {
    const elegir = (tema: string) => {
      const temas = Object.keys(PALABRAS)
      const t = tema === 'azar' ? temas[Math.floor(Math.random() * temas.length)] : tema
      const lista = PALABRAS[t]
      alListo({ estado: { palabra: lista[Math.floor(Math.random() * lista.length)].toUpperCase(), pista: t, letras: [], adivina: 'autor' }, turno: 'autor' })
    }
    return (
      <div className="flex flex-col gap-3 rounded-2xl bg-white p-4">
        <p className="text-sm text-suave">La compu piensa una palabra. Elegí el tema:</p>
        <div className="grid grid-cols-2 gap-2">
          {Object.keys(PALABRAS).map((t) => <button key={t} type="button" className={botonSuave} onClick={() => elegir(t)}>{t}</button>)}
          <button type="button" className={boton} onClick={() => elegir('azar')}>Al azar</button>
        </div>
      </div>
    )
  }

  const quien = modo === 'distancia' ? nombre(otro(yo)) : nombre('pareja')
  function listo(e: FormEvent) {
    e.preventDefault()
    const p = limpiar(palabra)
    if (!p) return setAviso('Solo letras y espacios (sin números ni signos).')
    if (letrasDe(p).size < 2 || p.replace(/ /g, '').length < 3) return setAviso('Que tenga al menos 3 letras.')
    setAviso('')
    sonar('enviar')
    alListo({ estado: { palabra: p, pista: pista.trim() || undefined, letras: [], adivina: otro(yo) }, turno: otro(yo) })
  }
  return (
    <form onSubmit={listo} className="flex flex-col gap-3 rounded-2xl bg-white p-4">
      <p className="text-sm text-suave">
        {modo === 'distancia' ? `Escribí una palabra o frase para que ${quien} la adivine.` : `Escribí la palabra sin que ${quien} mire 🙈`} Puede ser un chiste interno, un lugar de ustedes, una comida…
      </p>
      <label className="text-sm text-suave">
        Palabra secreta
        <span className="flex gap-2">
          <input className={campo} type={ver ? 'text' : 'password'} value={palabra} onChange={(e) => setPalabra(e.target.value)} maxLength={30}
            autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} />
          <button type="button" onClick={() => setVer(!ver)} className="shrink-0 p-2 text-suave" aria-label={ver ? 'Ocultar la palabra' : 'Ver la palabra'}>
            {ver ? <IconEyeOff size={20} /> : <IconEye size={20} />}
          </button>
        </span>
      </label>
      <label className="text-sm text-suave">
        Pista (opcional)
        <input className={campo} value={pista} onChange={(e) => setPista(e.target.value)} maxLength={40} placeholder="Una comida" />
      </label>
      {aviso && <p role="alert" className="text-sm text-rosa">{aviso}</p>}
      <p className="text-xs text-suave">Tiene {MAX} pétalos: cada letra que no está le saca uno. Si adivina antes de que la flor se quede pelada, gana; si no, ganás vos.</p>
      <button className={boton}>{modo === 'distancia' ? `Desafiar a ${quien}` : `Listo, pasale el celu a ${quien}`}</button>
    </form>
  )
}

export const ahorcado: DefJuego<EstadoAhorcado> = {
  juego: 'ahorcado',
  nombre: 'Ahorcado',
  lema: 'Me quiere, no me quiere…',
  modos: ['mismo', 'compu'],
  Preparar,
  Tablero,
  texto: (e, yo, modo, nombre) => {
    const quedan = MAX - errores(e)
    const petalos = `${quedan} ${quedan === 1 ? 'pétalo' : 'pétalos'}`
    if (modo === 'compu') return `Te quedan ${petalos}`
    if (modo === 'mismo') return `Adivina ${nombre('pareja')} · ${petalos}`
    return e.adivina && e.adivina !== yo ? `${nombre(e.adivina)} está adivinando` : `Te toca · ${petalos}`
  },
}
