// Ajustes de cada celular (no se comparten con el otro): sonidos, fondo de fotos y chat
import { useSyncExternalStore } from 'react'

export type EstiloFondo = 'collage' | 'foto' | 'nada'
export type Intensidad = 'suave' | 'normal' | 'fuerte'
export type ColorChat = 'rosa' | 'salvia' | 'lavanda' | 'cielo' | 'miel' | 'chocolate'
export type FondoChat = 'liso' | 'corazones' | 'estrellas' | 'foto'
export type Preferencias = {
  sonido: boolean
  volumen: number // 0.3 bajo, 0.6 medio, 1 alto
  fondo: EstiloFondo
  intensidad: Intensidad
  album: string | null // álbum del fondo (null: todas las fotos)
  apodo: string // cómo ves al otro en la app ('' = su nombre)
  chatColor: ColorChat // color de tus mensajes
  chatFondo: FondoChat
  chatFoto: string | null // foto de la galería para el fondo del chat
}

const CLAVE = 'rincon.preferencias'
const PORDEFECTO: Preferencias = {
  sonido: true, volumen: 0.6, fondo: 'collage', intensidad: 'normal', album: null,
  apodo: '', chatColor: 'rosa', chatFondo: 'liso', chatFoto: null,
}
const oyentes = new Set<() => void>()
let actuales: Preferencias = leer()

function leer(): Preferencias {
  try {
    return { ...PORDEFECTO, ...JSON.parse(localStorage.getItem(CLAVE) ?? '{}') }
  } catch {
    return PORDEFECTO
  }
}

export const preferencias = () => actuales

export function cambiarPreferencias(cambios: Partial<Preferencias>) {
  actuales = { ...actuales, ...cambios }
  try {
    localStorage.setItem(CLAVE, JSON.stringify(actuales))
  } catch {
    // si no se puede guardar, queda para esta vez
  }
  oyentes.forEach((f) => f())
}

export function usePreferencias() {
  return useSyncExternalStore(
    (f) => {
      oyentes.add(f)
      return () => oyentes.delete(f)
    },
    () => actuales,
  )
}
