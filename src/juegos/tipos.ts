import type { ComponentType } from 'react'
import type { JuegoTurnos, Resultado, Rol } from '../lib/tipos'

export const otro = (r: Rol): Rol => (r === 'autor' ? 'pareja' : 'autor')
export const alAzar = <T,>(a: T, b: T): T => (Math.random() < 0.5 ? a : b)

export type Jugada<E> = { estado: E; turno: Rol; ganador?: Resultado }

export type PropsTablero<E> = {
  estado: E
  turno: Rol
  ganador?: Resultado
  yo: Rol // desde qué lado se ve el tablero
  puedoJugar: boolean
  local: boolean
  nombre: (r: Rol) => string
  jugar: (j: Jugada<E>) => void
}

export type PropsPreparar<E> = { yo: Rol; local: boolean; alListo: (j: Jugada<E>) => void }

export type DefJuego<E> = {
  juego: JuegoTurnos
  nombre: string
  lema: string
  modoLocal: 'mismo' | 'compu' // en este celular: pasándose el celular, o contra la compu
  nombresLocales?: Record<Rol, string>
  inicial?: (yo: Rol, local: boolean) => Jugada<E>
  Preparar?: ComponentType<PropsPreparar<E>>
  compu?: (estado: E) => Jugada<E> // la compu juega del lado "pareja"
  Tablero: ComponentType<PropsTablero<E>>
}
