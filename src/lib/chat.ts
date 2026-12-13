import { useLista } from './datos'
import { useSesion } from './sesion'
import type { Mensaje } from './tipos'

// Mensajes del otro que todavía no leíste (para los numeritos del inicio y del menú)
export function useChatSinLeer() {
  const { rol } = useSesion()
  const mensajes = useLista('mensajes')
  const lecturas = useLista('lecturas')
  const mia = lecturas.lista.find((l) => l.rol === rol)
  const desde = mia ? Date.parse(mia.leidoHasta) : 0
  const nuevos = mensajes.lista.filter((m) => m.de !== rol && Date.parse(m.creado) > desde)
  return { cantidad: lecturas.cargando ? 0 : nuevos.length, ultimo: nuevos.at(-1) }
}

// Un mensaje de 1 a 3 emojis solos se muestra grande y sin globito
export function soloEmojis(texto: string): boolean {
  const t = texto.replace(/\s/g, '')
  if (!t || !/^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|‍|️)+$/u.test(t)) return false
  return (t.match(/\p{Extended_Pictographic}/gu)?.length ?? 0) <= 3
}

export const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })

// "Hoy", "Ayer" o "12 de diciembre"
export function diaDelChat(iso: string, ahora = new Date()): string {
  const f = new Date(iso)
  if (f.toDateString() === ahora.toDateString()) return 'Hoy'
  const ayer = new Date(ahora)
  ayer.setDate(ahora.getDate() - 1)
  if (f.toDateString() === ayer.toDateString()) return 'Ayer'
  return f.toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: f.getFullYear() === ahora.getFullYear() ? undefined : 'numeric' })
}

// Lo que se muestra de un mensaje en una línea (inicio, avisos)
export function resumen(m: Mensaje): string {
  const t = m.texto.trim()
  if (m.foto || m.fotoBorrada) return t ? `📷 ${t}` : '📷 Foto'
  if (m.audio) return t ? `🎤 ${t}` : '🎤 Audio'
  return t
}
