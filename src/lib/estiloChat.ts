import type { CSSProperties } from 'react'
import type { ColorChat, FondoChat } from './preferencias'

// Colores para tus mensajes (todos con buen contraste para el texto blanco)
export const COLORES_CHAT: Record<ColorChat, { nombre: string; fondo: string }> = {
  rosa: { nombre: 'Rosa', fondo: '#a8465f' },
  salvia: { nombre: 'Salvia', fondo: '#45603f' },
  lavanda: { nombre: 'Lavanda', fondo: '#6a5a9c' },
  cielo: { nombre: 'Cielo', fondo: '#3d6b8f' },
  miel: { nombre: 'Miel', fondo: '#8a5d12' },
  chocolate: { nombre: 'Chocolate', fondo: '#5a3a2e' },
}

export const FONDOS_CHAT: { id: FondoChat; nombre: string }[] = [
  { id: 'liso', nombre: 'Liso' },
  { id: 'corazones', nombre: 'Corazones' },
  { id: 'estrellas', nombre: 'Estrellas' },
  { id: 'foto', nombre: 'Foto' },
]

const dibujo = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
const corazon = 'M12 21s-7-4.4-9.3-9A5.3 5.3 0 0 1 12 6a5.3 5.3 0 0 1 9.3 6c-2.3 4.6-9.3 9-9.3 9z'
const estrella = 'M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8z'
const CORAZONES = dibujo(`<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 72 72"><g fill="#a8465f" fill-opacity=".09"><path transform="translate(4 4) scale(.9)" d="${corazon}"/><path transform="translate(42 38) scale(.65) rotate(15 12 12)" d="${corazon}"/><path transform="translate(46 2) scale(.45) rotate(-12 12 12)" d="${corazon}"/><path transform="translate(8 46) scale(.5) rotate(10 12 12)" d="${corazon}"/></g></svg>`)
const ESTRELLAS = dibujo(`<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><g fill="#d9a441" fill-opacity=".22"><path transform="translate(6 8) scale(.8)" d="${estrella}"/><path transform="translate(50 40) scale(.55)" d="${estrella}"/><path transform="translate(52 4) scale(.35)" d="${estrella}"/><path transform="translate(14 54) scale(.45)" d="${estrella}"/></g><g fill="#a8465f" fill-opacity=".12"><circle cx="40" cy="22" r="1.6"/><circle cx="30" cy="70" r="1.3"/><circle cx="72" cy="66" r="1.4"/></g></svg>`)

// El fondo del chat; para la foto, con un velo claro para que se lean los mensajes
export function fondoDelChat(fondo: FondoChat, foto?: string): CSSProperties {
  const base = { backgroundColor: 'var(--color-fondo)' }
  if (fondo === 'corazones') return { ...base, backgroundImage: CORAZONES }
  if (fondo === 'estrellas') return { ...base, backgroundImage: ESTRELLAS }
  if (fondo === 'foto' && foto)
    return { ...base, backgroundImage: `linear-gradient(rgb(253 246 245 / .72), rgb(253 246 245 / .72)), url("${foto}")`, backgroundSize: 'cover', backgroundPosition: 'center' }
  return base
}
