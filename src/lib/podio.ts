// Cuentas del podio: quién ganó cuántas partidas entre ustedes dos (a distancia o en un mismo celular).
// Lo jugado contra la compu no cuenta.
import type { Ganada, JuegoTurnos, Rol } from './tipos'

export const JUEGOS: { juego: JuegoTurnos; nombre: string; titulo: string }[] = [
  { juego: 'cuatro', nombre: '4 en raya', titulo: 'Manda en el 4 en raya' },
  { juego: 'flota', nombre: 'Hundir la flota', titulo: 'Almirante de la flota' },
  { juego: 'ajedrez', nombre: 'Ajedrez', titulo: 'Cerebro del ajedrez' },
  { juego: 'memory', nombre: 'Memory', titulo: 'Memoria de elefante' },
  { juego: 'tutifruti', nombre: 'Tutifruti', titulo: 'Diccionario andante' },
  { juego: 'ahorcado', nombre: 'Ahorcado', titulo: 'Adivina hasta lo imposible' },
  { juego: 'conoces', nombre: '¿Cuánto me conocés?', titulo: 'Lee la mente del otro' },
]
// Todos los juegos con partidas (para "partida abierta" en el inicio). ¿Qué preferís? no tiene ganador: no va al podio
export const TODOS_LOS_JUEGOS: { juego: JuegoTurnos; nombre: string }[] = [...JUEGOS, { juego: 'preferis', nombre: '¿Qué preferís?' }]
const EN_PODIO = new Set<string>(JUEGOS.map((j) => j.juego))
export const cuentaEnPodio = (g: Ganada) => EN_PODIO.has(g.juego)

export type Cuenta = { autor: number; pareja: number; empate: number }
const cero = (): Cuenta => ({ autor: 0, pareja: 0, empate: 0 })

export function contar(todas: Ganada[]) {
  const lista = todas.filter(cuentaEnPodio)
  const total = cero()
  const porJuego = Object.fromEntries(JUEGOS.map((j) => [j.juego, cero()])) as Record<JuegoTurnos, Cuenta>
  for (const g of lista) {
    total[g.ganador]++
    porJuego[g.juego] ??= cero()
    porJuego[g.juego][g.ganador]++
  }
  // Racha: cuántas seguidas viene ganando el último que ganó (la lista viene de la más nueva a la más vieja)
  let racha: { quien: Rol; cuantas: number } | undefined
  for (const g of lista) {
    if (g.ganador === 'empate') break
    if (!racha) racha = { quien: g.ganador, cuantas: 1 }
    else if (g.ganador === racha.quien) racha.cuantas++
    else break
  }
  return { total, porJuego, partidas: lista.length, racha }
}

export const lider = (c: Cuenta): Rol | 'empate' => (c.autor === c.pareja ? 'empate' : c.autor > c.pareja ? 'autor' : 'pareja')
