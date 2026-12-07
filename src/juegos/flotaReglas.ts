// Reglas de hundir la flota, sin nada de pantalla (las usa también el modo de prueba)
import type { Resultado as Final, Rol } from '../lib/tipos'

export const N = 10
export const TAMANOS = [5, 4, 3, 3, 2]
export type Tiro = 'agua' | 'tocado' | 'hundido'
export type EstadoFlota = {
  n?: number // las partidas viejas eran de 8x8
  fase?: 'colocando' | 'jugando'
  flotas: Record<Rol, number[][] | null>
  tiros: Record<Rol, number[]>
  ultimo?: { quien: Rol; celda: number; resultado: Tiro }
}
type Jugada = { estado: EstadoFlota; turno: Rol; ganador?: Final }

const otro = (r: Rol): Rol => (r === 'autor' ? 'pareja' : 'autor')
const azar = (n: number) => Math.floor(Math.random() * n)
export const lado = (e: EstadoFlota) => e.n ?? 8

export function vecinas(i: number, diagonales: boolean, n = N) {
  const f = Math.floor(i / n)
  const c = i % n
  const pasos = diagonales ? [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]] : [[-1, 0], [1, 0], [0, -1], [0, 1]]
  return pasos.filter(([df, dc]) => f + df >= 0 && f + df < n && c + dc >= 0 && c + dc < n).map(([df, dc]) => (f + df) * n + c + dc)
}

// Las casillas que ocuparía un barco de largo t empezando en "inicio" (o null si se sale)
export function casillas(inicio: number, t: number, horizontal: boolean, n = N): number[] | null {
  const f = Math.floor(inicio / n)
  const c = inicio % n
  if (horizontal ? c + t > n : f + t > n) return null
  return Array.from({ length: t }, (_, j) => (horizontal ? inicio + j : inicio + j * n))
}

// Un barco entra si no pisa ni toca (tampoco en diagonal) a los otros
export function entra(celdas: number[], otros: number[][], n = N) {
  const ocupadas = new Set(otros.flat())
  return celdas.every((x) => !ocupadas.has(x) && vecinas(x, true, n).every((v) => !ocupadas.has(v)))
}

export function flotaAlAzar(n = N, tamanos = TAMANOS): number[][] {
  for (;;) {
    const barcos: number[][] = []
    for (const t of tamanos) {
      for (let k = 0; k < 400; k++) {
        const celdas = casillas(azar(n * n), t, Math.random() < 0.5, n)
        if (celdas && entra(celdas, barcos, n)) {
          barcos.push(celdas)
          break
        }
      }
    }
    if (barcos.length === tamanos.length) return barcos
  }
}

export const hundido = (barco: number[], tiros: number[]) => barco.every((x) => tiros.includes(x))

export function partidaNueva(contraCompu: boolean): EstadoFlota {
  return {
    n: N,
    fase: 'colocando',
    flotas: { autor: null, pareja: contraCompu ? flotaAlAzar() : null },
    tiros: { autor: [], pareja: [] },
  }
}

// Alguien terminó de acomodar sus barcos. Si ya estaban los dos, arranca la guerra (empieza uno al azar)
export function unirFlota(estado: EstadoFlota, turno: Rol, quien: Rol, barcos: number[][]): Jugada {
  if (estado.flotas[quien]) return { estado, turno }
  const flotas = { ...estado.flotas, [quien]: barcos }
  if (!flotas[otro(quien)]) return { estado: { ...estado, flotas }, turno }
  return { estado: { ...estado, flotas, fase: 'jugando' }, turno: Math.random() < 0.5 ? 'autor' : 'pareja' }
}

export function disparar(estado: EstadoFlota, yo: Rol, celda: number): Jugada {
  const rival = otro(yo)
  const flota = estado.flotas[rival]!
  const tiros = [...estado.tiros[yo], celda]
  const barco = flota.find((b) => b.includes(celda))
  const resultado: Tiro = !barco ? 'agua' : hundido(barco, tiros) ? 'hundido' : 'tocado'
  const todos = flota.every((b) => hundido(b, tiros))
  return {
    estado: { ...estado, tiros: { ...estado.tiros, [yo]: tiros }, ultimo: { quien: yo, celda, resultado } },
    // Si le pegás, seguís tirando
    turno: barco ? yo : rival,
    ganador: todos ? yo : undefined,
  }
}

// La compu (lado "pareja"): si tocó un barco busca alrededor; si no, tira salteado como en un tablero de damas
export function tiroCompu(estado: EstadoFlota): Jugada {
  const n = lado(estado)
  const tiros = estado.tiros.pareja
  const flota = estado.flotas.autor!
  const libres = (cs: number[]) => cs.filter((x) => !tiros.includes(x))
  const heridos = tiros.filter((t) => flota.some((b) => b.includes(t) && !hundido(b, tiros)))
  // Alrededor de un barco hundido no puede haber otro
  const prohibidas = new Set(flota.filter((b) => hundido(b, tiros)).flatMap((b) => b.flatMap((x) => vecinas(x, true, n))))
  const posibles = (cs: number[]) => libres(cs).filter((x) => !prohibidas.has(x))
  let opciones: number[] = []
  if (heridos.length > 1) {
    const vertical = heridos[0] % n === heridos[1] % n
    opciones = posibles(heridos.flatMap((h) => vecinas(h, false, n)).filter((v) => (vertical ? v % n === heridos[0] % n : Math.floor(v / n) === Math.floor(heridos[0] / n))))
  }
  if (!opciones.length && heridos.length) opciones = posibles(heridos.flatMap((h) => vecinas(h, false, n)))
  if (!opciones.length) {
    const todas = posibles(Array.from({ length: n * n }, (_, i) => i))
    const salteadas = todas.filter((i) => (Math.floor(i / n) + (i % n)) % 2 === 0)
    opciones = salteadas.length ? salteadas : todas.length ? todas : libres(Array.from({ length: n * n }, (_, i) => i))
  }
  return disparar(estado, 'pareja', opciones[azar(opciones.length)])
}
