// Si una partida espera algo de vos (para el "Te toca" de la lista de juegos). No carga los juegos.
import type { Partida, Rol } from '../lib/tipos'

type Datos = {
  fase?: string
  flotas?: Record<string, unknown>
  tiempos?: Record<string, unknown>
  respuestas?: Record<string, unknown>
  correcciones?: Record<string, unknown>
  elecciones?: Record<string, unknown>
}

export function teToca(p: Partida, rol: Rol): boolean {
  if (p.ganador) return false
  const e = (p.estado ?? {}) as Datos
  switch (p.juego) {
    case 'flota':
      return e.fase === 'colocando' ? !e.flotas?.[rol] : p.turno === rol
    case 'memory':
      return !e.tiempos?.[rol]
    case 'preferis':
      return !e.elecciones?.[rol]
    case 'conoces':
      return !e.respuestas?.[rol]
    case 'tutifruti':
      if (!e.respuestas?.[rol]) return true
      return !!e.respuestas.autor && !!e.respuestas.pareja && !e.correcciones?.[rol]
    default:
      return p.turno === rol
  }
}
