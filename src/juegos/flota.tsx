import { IconRefresh } from '@tabler/icons-react'
import { useState } from 'react'
import { boton, botonSuave } from '../lib/estilos'
import type { Rol } from '../lib/tipos'
import { otro, type DefJuego, type Jugada, type PropsPreparar, type PropsTablero } from './tipos'

const N = 8
const TAMANOS = [4, 3, 3, 2, 2]
type Resultado = 'agua' | 'tocado' | 'hundido'
export type EstadoFlota = {
  flotas: Record<Rol, number[][] | null>
  tiros: Record<Rol, number[]>
  ultimo?: { quien: Rol; celda: number; resultado: Resultado }
}

const azar = (n: number) => Math.floor(Math.random() * n)
const vecinas = (i: number, diagonales: boolean) => {
  const f = Math.floor(i / N)
  const c = i % N
  const pasos = diagonales ? [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]] : [[-1, 0], [1, 0], [0, -1], [0, 1]]
  return pasos.filter(([df, dc]) => f + df >= 0 && f + df < N && c + dc >= 0 && c + dc < N).map(([df, dc]) => (f + df) * N + c + dc)
}

// Barcos al azar, sin tocarse entre ellos (ni en diagonal)
export function flotaAlAzar(): number[][] {
  for (;;) {
    const ocupadas = new Set<number>()
    const barcos: number[][] = []
    for (const t of TAMANOS) {
      for (let k = 0; k < 300; k++) {
        const horizontal = Math.random() < 0.5
        const f = azar(horizontal ? N : N - t + 1)
        const c = azar(horizontal ? N - t + 1 : N)
        const celdas = Array.from({ length: t }, (_, j) => (horizontal ? f * N + c + j : (f + j) * N + c))
        if (celdas.every((x) => !ocupadas.has(x) && vecinas(x, true).every((v) => !ocupadas.has(v)))) {
          barcos.push(celdas)
          celdas.forEach((x) => ocupadas.add(x))
          break
        }
      }
    }
    if (barcos.length === TAMANOS.length) return barcos
  }
}

const hundido = (barco: number[], tiros: number[]) => barco.every((x) => tiros.includes(x))

export function disparar(estado: EstadoFlota, yo: Rol, celda: number): Jugada<EstadoFlota> {
  const rival = otro(yo)
  const flota = estado.flotas[rival]!
  const tiros = [...estado.tiros[yo], celda]
  const barco = flota.find((b) => b.includes(celda))
  const resultado: Resultado = !barco ? 'agua' : hundido(barco, tiros) ? 'hundido' : 'tocado'
  const todos = flota.every((b) => hundido(b, tiros))
  return {
    estado: { ...estado, tiros: { ...estado.tiros, [yo]: tiros }, ultimo: { quien: yo, celda, resultado } },
    // Si le pegás, seguís tirando
    turno: barco ? yo : rival,
    ganador: todos ? yo : undefined,
  }
}

// La compu (lado "pareja"): si tocó un barco busca alrededor, si no tira al azar
function compu(estado: EstadoFlota): Jugada<EstadoFlota> {
  const tiros = estado.tiros.pareja
  const flota = estado.flotas.autor!
  const libres = (cs: number[]) => cs.filter((x) => !tiros.includes(x))
  const heridos = tiros.filter((t) => flota.some((b) => b.includes(t) && !hundido(b, tiros)))
  let opciones: number[] = []
  if (heridos.length > 1) {
    const misma = heridos[0] % N === heridos[1] % N ? 'vertical' : 'horizontal'
    opciones = libres(heridos.flatMap((h) => vecinas(h, false)).filter((v) => (misma === 'vertical' ? v % N === heridos[0] % N : Math.floor(v / N) === Math.floor(heridos[0] / N))))
  }
  if (!opciones.length && heridos.length) opciones = libres(heridos.flatMap((h) => vecinas(h, false)))
  if (!opciones.length) {
    const todas = libres(Array.from({ length: N * N }, (_, i) => i))
    const salteadas = todas.filter((i) => (Math.floor(i / N) + (i % N)) % 2 === 0)
    opciones = salteadas.length ? salteadas : todas
  }
  return disparar(estado, 'pareja', opciones[azar(opciones.length)])
}

function Grilla({ chica, celda }: { chica?: boolean; celda: (i: number) => { clase: string; marca?: string; alTocar?: () => void; etiqueta: string } }) {
  return (
    <div className={`grid grid-cols-8 gap-0.5 rounded-xl bg-salvia-claro p-1 ${chica ? 'mx-auto w-44' : ''}`}>
      {Array.from({ length: N * N }, (_, i) => {
        const { clase, marca, alTocar, etiqueta } = celda(i)
        const Tag = alTocar ? 'button' : 'span'
        return (
          <Tag key={i} {...(alTocar ? { type: 'button' as const, onClick: alTocar } : {})} aria-label={etiqueta}
            className={`flex aspect-square items-center justify-center rounded-[4px] ${chica ? 'text-[9px]' : 'text-sm'} ${clase}`}>
            {marca}
          </Tag>
        )
      })}
    </div>
  )
}

function Colocar({ alListo, texto }: { alListo: (barcos: number[][]) => void; texto: string }) {
  const [barcos, setBarcos] = useState(flotaAlAzar)
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-suave">Así quedó tu flota: un barco de 4, dos de 3 y dos de 2. Si no te gusta, reacomodala.</p>
      <Grilla celda={(i) => (barcos.some((b) => b.includes(i)) ? { clase: 'bg-salvia', etiqueta: 'Barco' } : { clase: 'bg-white', etiqueta: 'Agua' })} />
      <div className="flex gap-2">
        <button type="button" className={`${botonSuave} flex items-center gap-1`} onClick={() => setBarcos(flotaAlAzar())}>
          <IconRefresh size={16} aria-hidden /> Reacomodar
        </button>
        <button type="button" className={`${boton} flex-1`} onClick={() => alListo(barcos)}>{texto}</button>
      </div>
    </div>
  )
}

function Preparar({ yo, local, alListo }: PropsPreparar<EstadoFlota>) {
  return (
    <Colocar
      texto={local ? '¡A la guerra!' : 'Listo, desafiar'}
      alListo={(barcos) =>
        alListo(
          local
            ? { estado: { flotas: { autor: barcos, pareja: flotaAlAzar() }, tiros: { autor: [], pareja: [] } }, turno: 'autor' }
            : { estado: { flotas: { [yo]: barcos, [otro(yo)]: null } as EstadoFlota['flotas'], tiros: { autor: [], pareja: [] } }, turno: otro(yo) },
        )
      }
    />
  )
}

const mensajes: Record<Resultado, string> = { agua: 'Agua', tocado: '¡Tocado!', hundido: '¡Hundido!' }

function Tablero({ estado, yo, ganador, puedoJugar, nombre, jugar }: PropsTablero<EstadoFlota>) {
  const rival = otro(yo)
  const mia = estado.flotas[yo]
  const suya = estado.flotas[rival]

  if (!mia)
    return puedoJugar ? (
      <Colocar texto="Listo" alListo={(barcos) => jugar({ estado: { ...estado, flotas: { ...estado.flotas, [yo]: barcos } }, turno: yo })} />
    ) : (
      <p className="text-sm text-suave">Esperando…</p>
    )
  if (!suya) return <p className="rounded-2xl bg-white p-4 text-sm text-suave">{nombre(rival)} todavía está acomodando su flota.</p>

  const misTiros = estado.tiros[yo]
  const susTiros = estado.tiros[rival]
  const hundidosSuyos = suya.filter((b) => hundido(b, misTiros)).length
  const hundidosMios = mia.filter((b) => hundido(b, susTiros)).length
  const u = estado.ultimo
  const aviso = u && (u.quien === yo ? mensajes[u.resultado] : u.resultado === 'agua' ? `${nombre(rival)} tiró al agua` : `${nombre(rival)}: ${mensajes[u.resultado].toLowerCase()}`)

  return (
    <div className="flex flex-col gap-3">
      {aviso && <p key={JSON.stringify(u)} className="pop text-center font-titulo text-lg text-rosa">{aviso}</p>}
      <div className="flex justify-between text-xs text-suave">
        <span>Flota de {nombre(rival)}</span>
        <span>Hundidos: {hundidosSuyos} de {suya.length}</span>
      </div>
      <Grilla
        celda={(i) => {
          // Al terminar se ven los barcos que quedaron escondidos
          if (!misTiros.includes(i) && ganador && suya.some((b) => b.includes(i))) return { clase: 'bg-salvia/40', etiqueta: 'Barco sin encontrar' }
          if (!misTiros.includes(i))
            return puedoJugar
              ? { clase: 'bg-white enabled:active:bg-rosa-claro', alTocar: () => jugar(disparar(estado, yo, i)), etiqueta: `Disparar a ${String.fromCharCode(65 + Math.floor(i / N))}${(i % N) + 1}` }
              : { clase: 'bg-white', etiqueta: 'Sin disparar' }
          const barco = suya.find((b) => b.includes(i))
          if (!barco) return { clase: 'bg-salvia-claro text-salvia', marca: '•', etiqueta: 'Agua' }
          return hundido(barco, misTiros)
            ? { clase: 'bg-tinta text-white', marca: '✕', etiqueta: 'Hundido' }
            : { clase: `bg-rosa text-white ${u?.celda === i && u.quien === yo ? 'pop' : ''}`, marca: '✕', etiqueta: 'Tocado' }
        }}
      />
      <div className="flex justify-between text-xs text-suave">
        <span>Tu flota</span>
        <span>Te hundieron: {hundidosMios} de {mia.length}</span>
      </div>
      <Grilla
        chica
        celda={(i) => {
          const barco = mia.some((b) => b.includes(i))
          const tocada = susTiros.includes(i)
          return barco
            ? { clase: tocada ? 'bg-rosa text-white' : 'bg-salvia', marca: tocada ? '✕' : undefined, etiqueta: tocada ? 'Tu barco, tocado' : 'Tu barco' }
            : { clase: tocada ? 'bg-salvia-claro text-salvia' : 'bg-white', marca: tocada ? '•' : undefined, etiqueta: tocada ? 'Agua' : 'Libre' }
        }}
      />
    </div>
  )
}

export const flota: DefJuego<EstadoFlota> = {
  juego: 'flota',
  nombre: 'Hundir la flota',
  lema: 'Tocado… ¡y hundido!',
  modoLocal: 'compu',
  Preparar,
  compu,
  Tablero,
}
