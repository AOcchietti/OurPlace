// Notificaciones al celular: averigua si se pueden usar y suscribe este celular
import { datos } from './datos'
import { supabase } from './supabase'

export type EstadoPush = 'instalar' | 'no-soportado' | 'bloqueado' | 'activo' | 'inactivo'

const esIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const instalada = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

function deB64url(s: string) {
  const base = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)
  return Uint8Array.from(atob(base), (c) => c.charCodeAt(0))
}

// La clave pública la da la función de Supabase: así siempre es la misma con la que firma las
// notificaciones. (Si el celular se suscribe con otra clave, Apple y Google las rechazan.)
async function clavePublica(): Promise<string> {
  try {
    const { data, error } = (await supabase?.functions.invoke('enviar-aviso', { body: { accion: 'clave' } })) ?? {}
    if (!error && data?.publica) return data.publica as string
  } catch {
    // probamos con la de Vercel
  }
  const deEntorno = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined
  if (deEntorno) return deEntorno
  throw new Error('Las notificaciones todavía no están configuradas en Supabase (falta la función enviar-aviso).')
}

// ¿La suscripción de este celular se hizo con esta clave?
function mismaClave(s: PushSubscription, clave: Uint8Array): boolean {
  const actual = s.options?.applicationServerKey
  if (!actual) return true // este navegador no lo dice: la damos por buena
  const a = new Uint8Array(actual)
  return a.length === clave.length && a.every((b, i) => b === clave[i])
}

// Suscribe este celular (o la rehace si estaba hecha con otra clave) y la anota en Supabase
async function suscribir(registro: ServiceWorkerRegistration, rehacer = false) {
  const clave = deB64url(await clavePublica())
  let s = await registro.pushManager.getSubscription()
  if (s && (rehacer || !mismaClave(s, clave))) {
    const vieja = s.endpoint
    await s.unsubscribe().catch(() => {})
    await datos.borrarSuscripcion(vieja).catch(() => {})
    s = null
  }
  s ??= await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: clave })
  const { keys } = s.toJSON()
  await datos.guardarSuscripcion({ endpoint: s.endpoint, p256dh: keys!.p256dh, auth: keys!.auth })
}

export async function estadoPush(): Promise<EstadoPush> {
  // En iPhone las notificaciones solo existen con la app agregada a la pantalla de inicio
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window))
    return esIOS() && !instalada() ? 'instalar' : 'no-soportado'
  if (Notification.permission === 'denied') return 'bloqueado'
  const registro = await navigator.serviceWorker.getRegistration()
  const suscripcion = await registro?.pushManager.getSubscription()
  return suscripcion && Notification.permission === 'granted' ? 'activo' : 'inactivo'
}

export async function activarPush(rehacer = false) {
  // Tiene que ser lo primero que pasa al tocar el botón (si no, iPhone no muestra el permiso)
  const permiso = await Notification.requestPermission()
  if (permiso !== 'granted')
    throw new Error(permiso === 'denied' ? 'Quedaron bloqueadas. Se pueden permitir desde los ajustes del celular.' : 'No se activaron. Probá de nuevo.')
  const registro = await navigator.serviceWorker.getRegistration()
  if (!registro) throw new Error('Las notificaciones funcionan en la app publicada, no con "npm run dev".')
  await suscribir(registro, rehacer)
}

// Al abrir la app: si las notificaciones ya estaban activadas, revisa que la suscripción esté bien
// hecha y anotada (por si cambió la clave o se borró de la base)
let revisada = false
export async function revisarPush() {
  if (revisada || !supabase || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return
  if (Notification.permission !== 'granted') return
  revisada = true
  const registro = await navigator.serviceWorker.getRegistration()
  if (!registro || !(await registro.pushManager.getSubscription())) return // de eso se encarga el botón "Activar"
  await suscribir(registro).catch(() => {})
}

// Notificación de prueba: le pide a la función que mande una a mis celulares y dice qué respondió cada servicio
export type ResultadoPrueba = { servicio: string; estado: number; detalle: string }
export async function probarPush(espera = 8): Promise<ResultadoPrueba[]> {
  const { data, error } = (await supabase?.functions.invoke('enviar-aviso', { body: { accion: 'probar', espera } })) ?? {}
  if (error) {
    const cuerpo = await (error as { context?: Response }).context?.json?.().catch(() => null)
    throw new Error(cuerpo?.error ? String(cuerpo.error) : 'No se pudo hablar con la función enviar-aviso de Supabase. ¿Está publicada?')
  }
  if (!data?.resultados) throw new Error('La función enviar-aviso que está en Supabase es una versión vieja: hay que actualizarla.')
  return data.resultados as ResultadoPrueba[]
}

// Qué quiere decir lo que respondió cada servicio de notificaciones
export function explicarPrueba(r: ResultadoPrueba): { bien: boolean; texto: string } {
  const quien = r.servicio.includes('apple') ? 'Apple (iPhone)' : r.servicio.includes('google') ? 'Google (Android)' : r.servicio.includes('mozilla') ? 'Firefox' : r.servicio
  if (r.estado >= 200 && r.estado < 300) return { bien: true, texto: `${quien}: la recibió y la manda al celular.` }
  if (r.estado === 404 || r.estado === 410) return { bien: false, texto: `${quien}: ese celular ya no estaba anotado. Tocá "Volver a activar" en ese celular.` }
  if (r.estado === 403 || /vapid|badjwt|credential|sender id/i.test(r.detalle))
    return { bien: false, texto: `${quien} la rechazó porque la clave no coincide. Tocá "Volver a activar" en ese celular.` }
  return { bien: false, texto: `${quien} respondió ${r.estado || 'con un error'}${r.detalle ? `: ${r.detalle}` : ''}` }
}

// El numerito sobre el ícono de la app (iPhone y Android, si lo permiten)
export function ponerNumerito(n: number) {
  try {
    const nav = navigator as { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> }
    void (n ? nav.setAppBadge?.(n) : nav.clearAppBadge?.())?.catch(() => {})
  } catch {
    // no pasa nada si no se puede
  }
}
