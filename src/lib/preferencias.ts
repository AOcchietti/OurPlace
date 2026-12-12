// Ajustes de cada celular (no se comparten con el otro): sonidos y fondo de fotos
import { useSyncExternalStore } from 'react'

export type EstiloFondo = 'collage' | 'foto' | 'nada'
export type Intensidad = 'suave' | 'normal' | 'fuerte'
export type Preferencias = {
  sonido: boolean
  volumen: number // 0.3 bajo, 0.6 medio, 1 alto
  fondo: EstiloFondo
  intensidad: Intensidad
  album: string | null // álbum del fondo (null: todas las fotos)
}

const CLAVE = 'rincon.preferencias'
const PORDEFECTO: Preferencias = { sonido: true, volumen: 0.6, fondo: 'collage', intensidad: 'normal', album: null }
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
