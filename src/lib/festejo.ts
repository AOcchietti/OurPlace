// Corazones, nieve, adornos, globos y confeti que aparecen por encima de todo.
// Cualquier pantalla puede llamar a festejar('corazones') y lo dibuja <Festejos />.
import { config } from '../config'

export type TipoFestejo = 'corazones' | 'globos' | 'confeti' | 'nieve' | 'navidad'

type Oyente = (tipo: TipoFestejo) => void
const oyentes = new Set<Oyente>()

import { sonar } from './sonidos'

export const festejar = (tipo: TipoFestejo) => {
  sonar('festejo')
  oyentes.forEach((f) => f(tipo))
}

export function escucharFestejos(f: Oyente) {
  oyentes.add(f)
  return () => void oyentes.delete(f)
}

// Según la temporada de config.ts (más corazones que nada, siempre)
const porTemporada: Record<typeof config.temporada, TipoFestejo[]> = {
  navidad: ['corazones', 'corazones', 'nieve', 'navidad'],
  normal: ['corazones', 'corazones', 'confeti', 'globos'],
}
export const festejoAlAzar = (): TipoFestejo => {
  const opciones = porTemporada[config.temporada]
  return opciones[Math.floor(Math.random() * opciones.length)]
}

// Para dar la bienvenida: corazones y, en Navidad, además nieve
export function festejarBienvenida() {
  festejar('corazones')
  if (config.temporada === 'navidad') setTimeout(() => festejar('nieve'), 500)
  else setTimeout(() => festejar('globos'), 500)
}

// Un festejo cada vez que se abre la app (no al cambiar de pantalla)
const CLAVE = 'rincon.festejado'
let festejado = false

export function marcarFestejado() {
  festejado = true
  try {
    sessionStorage.setItem(CLAVE, '1')
  } catch {
    // sin sessionStorage: alcanza con la variable
  }
}

export function festejarAlAbrir() {
  let yaEstaba = festejado
  try {
    yaEstaba ||= sessionStorage.getItem(CLAVE) === '1'
  } catch {
    // nada
  }
  if (yaEstaba) return
  marcarFestejado()
  setTimeout(() => festejar(festejoAlAzar()), 500)
}
