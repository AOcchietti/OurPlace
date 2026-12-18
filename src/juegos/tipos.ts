import type { ComponentType } from 'react'
import type { JuegoTurnos, Resultado, Rol } from '../lib/tipos'

export const otro = (r: Rol): Rol => (r === 'autor' ? 'pareja' : 'autor')
export const alAzar = <T,>(a: T, b: T): T => (Math.random() < 0.5 ? a : b)

export type Jugada<E> = { estado: E; turno: Rol; ganador?: Resultado }

// a distancia (cada uno en su celular), pasándose el mismo celular, o contra la compu
export type ModoLocal = 'mismo' | 'compu'
export type Modo = 'distancia' | ModoLocal

export type PropsTablero<E> = {
  estado: E
  turno: Rol
  ganador?: Resultado
  yo: Rol // desde qué lado se ve el tablero
  puedoJugar: boolean
  modo: Modo
  local: boolean
  nombre: (r: Rol) => string
  jugar: (j: Jugada<E>) => void
  // Para terminar sin que sea tu turno (por ejemplo, al otro se le acabó el tiempo)
  terminar: (ganador: Resultado, estado: E) => void
  // Hundir la flota: terminaste de acomodar los barcos (no hace falta que sea tu turno)
  listo: (barcos: number[][]) => void
  // Juegos donde cada uno juega su parte (memory, tutifruti): guarda estado[clave][quien].
  // A distancia "quien" es siempre uno mismo; en un mismo celular es el que está jugando.
  poner: (clave: string, valor: unknown, quien: Rol) => void
  // Id de la partida (para recordar cosas a medio hacer en este celular)
  id: string
}

export type PropsPreparar<E> = { yo: Rol; modo: Modo; nombre: (r: Rol) => string; alListo: (j: Jugada<E>) => void }

export type DefJuego<E> = {
  juego: JuegoTurnos
  nombre: string
  lema: string
  modos: ModoLocal[] // qué se puede jugar en este celular, además de a distancia
  nombresLocales?: Record<Rol, string>
  inicial?: (yo: Rol, modo: Modo) => Jugada<E>
  Preparar?: ComponentType<PropsPreparar<E>> // pantalla de opciones antes de empezar
  compu?: (estado: E) => Jugada<E> | Promise<Jugada<E>> // la compu juega del lado "pareja"
  unir?: (estado: E, turno: Rol, quien: Rol, barcos: number[][]) => Jugada<E>
  texto?: (estado: E, yo: Rol, modo: Modo, nombre: (r: Rol) => string) => string | undefined // reemplaza "Te toca"
  // Juegos donde cada uno juega su parte: con todo cargado, quién ganó (lo calcula cualquiera de los dos celulares)
  resolver?: (estado: E) => Resultado | undefined
  // Juegos sin ganador (¿Qué preferís?): no suman al podio, no hay "Rendirme" y el final lo cuenta "final"
  cooperativo?: boolean
  // Reemplaza "¡Ganaste!", "Empate", etc. cuando la partida terminó
  final?: (estado: E, ganador: Resultado, yo: Rol, modo: Modo, nombre: (r: Rol) => string) => string | undefined
  Tablero: ComponentType<PropsTablero<E>>
}

// "cuantos" números distintos al azar entre 0 y total-1 (para elegir preguntas)
export function alAzarVarios(total: number, cuantos: number): number[] {
  const l = Array.from({ length: total }, (_, i) => i)
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[l[i], l[j]] = [l[j], l[i]]
  }
  return l.slice(0, cuantos)
}

// Lo que vas respondiendo en este celular, para poder salir y seguir después
export function leerAvance<T>(clave: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(clave) ?? 'null') as T | null
  } catch {
    return null
  }
}
export function guardarAvance(clave: string, valor: unknown) {
  try {
    if (valor === null) localStorage.removeItem(clave)
    else localStorage.setItem(clave, JSON.stringify(valor))
  } catch {
    // sin almacenamiento: se sigue igual mientras la pantalla esté abierta
  }
}
