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
  Tablero: ComponentType<PropsTablero<E>>
}
