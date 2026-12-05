// Notificaciones al celular: averigua si se pueden usar y suscribe este celular
import { datos } from './datos'

const clave = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

export type EstadoPush = 'sin-clave' | 'instalar' | 'no-soportado' | 'bloqueado' | 'activo' | 'inactivo'

const esIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const instalada = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

function deB64url(s: string) {
  const base = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)
  return Uint8Array.from(atob(base), (c) => c.charCodeAt(0))
}

export async function estadoPush(): Promise<EstadoPush> {
  if (!clave) return 'sin-clave'
  // En iPhone las notificaciones solo existen con la app agregada a la pantalla de inicio
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window))
    return esIOS() && !instalada() ? 'instalar' : 'no-soportado'
  if (Notification.permission === 'denied') return 'bloqueado'
  const registro = await navigator.serviceWorker.getRegistration()
  const suscripcion = await registro?.pushManager.getSubscription()
  return suscripcion && Notification.permission === 'granted' ? 'activo' : 'inactivo'
}

export async function activarPush() {
  // Tiene que ser lo primero que pasa al tocar el botón (si no, iPhone no muestra el permiso)
  const permiso = await Notification.requestPermission()
  if (permiso !== 'granted')
    throw new Error(permiso === 'denied' ? 'Quedaron bloqueadas. Se pueden permitir desde los ajustes del celular.' : 'No se activaron. Probá de nuevo.')
  const registro = await navigator.serviceWorker.getRegistration()
  if (!registro) throw new Error('Las notificaciones funcionan en la app publicada, no con "npm run dev".')
  const suscripcion =
    (await registro.pushManager.getSubscription()) ??
    (await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: deB64url(clave!) }))
  const { keys } = suscripcion.toJSON()
  await datos.guardarSuscripcion({ endpoint: suscripcion.endpoint, p256dh: keys!.p256dh, auth: keys!.auth })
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
