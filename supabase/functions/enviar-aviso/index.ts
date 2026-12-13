// Manda al celular las notificaciones de los avisos nuevos del buzón.
// Se publica en Supabase con el nombre "enviar-aviso" y sin verificación de JWT.
// Las claves de las notificaciones (VAPID) las crea sola la primera vez y las guarda en la
// base de datos (privado.ajustes). Si existen los secrets VAPID_PUBLIC_KEY y VAPID_PRIVATE_KEY, usa esos.
// No usa librerías: el cifrado de las notificaciones (RFC 8291 y 8292) está hecho con Web Crypto.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-region, x-supabase-api-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const texto = new TextEncoder()

export function aB64url(datos: ArrayBuffer | Uint8Array): string {
  const bytes = datos instanceof Uint8Array ? datos : new Uint8Array(datos)
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function deB64url(s: string): Uint8Array {
  const base = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)
  return Uint8Array.from(atob(base), (c) => c.charCodeAt(0))
}

function unir(...partes: Uint8Array[]): Uint8Array {
  const total = new Uint8Array(partes.reduce((n, p) => n + p.length, 0))
  let i = 0
  for (const p of partes) {
    total.set(p, i)
    i += p.length
  }
  return total
}

async function hmac(clave: Uint8Array, datos: Uint8Array): Promise<Uint8Array> {
  // new Uint8Array(...) copia el buffer: así compila con cualquier versión de TypeScript
  const k = await crypto.subtle.importKey('raw', new Uint8Array(clave), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, new Uint8Array(datos)))
}

// Cifra el mensaje para un celular (Content-Encoding: aes128gcm)
export async function cifrar(mensaje: Uint8Array, p256dh: string, auth: string): Promise<Uint8Array> {
  const publicaCelular = deB64url(p256dh)
  const secreto = deB64url(auth)
  const efimero = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair
  const publicaServidor = new Uint8Array(await crypto.subtle.exportKey('raw', efimero.publicKey))
  const celular = await crypto.subtle.importKey('raw', new Uint8Array(publicaCelular), { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const compartido = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: celular }, efimero.privateKey, 256))

  const prkClave = await hmac(secreto, compartido)
  const ikm = (await hmac(prkClave, unir(texto.encode('WebPush: info\0'), publicaCelular, publicaServidor, new Uint8Array([1])))).slice(0, 32)
  const sal = crypto.getRandomValues(new Uint8Array(16))
  const prk = await hmac(sal, ikm)
  const cek = (await hmac(prk, unir(texto.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16)
  const nonce = (await hmac(prk, unir(texto.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12)
  const aes = await crypto.subtle.importKey('raw', new Uint8Array(cek), 'AES-GCM', false, ['encrypt'])
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: new Uint8Array(nonce) }, aes, new Uint8Array(unir(mensaje, new Uint8Array([2])))))

  const tamRegistro = new Uint8Array(4)
  new DataView(tamRegistro.buffer).setUint32(0, 4096)
  return unir(sal, tamRegistro, new Uint8Array([publicaServidor.length]), publicaServidor, cifrado)
}

// Firma que identifica a este servidor ante el servicio de notificaciones (VAPID)
export async function firmaVapid(endpoint: string, sujeto: string, publica: string, privada: string): Promise<string> {
  const pub = deB64url(publica)
  const jwk = { kty: 'EC', crv: 'P-256', x: aB64url(pub.slice(1, 33)), y: aB64url(pub.slice(33, 65)), d: privada, ext: true }
  const clave = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  const cabecera = aB64url(texto.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))
  const datos = aB64url(texto.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: sujeto })))
  const firma = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, clave, texto.encode(`${cabecera}.${datos}`))
  return `${cabecera}.${datos}.${aB64url(firma)}`
}

type Vapid = { publica: string; privada: string; sujeto: string }
type Celular = { endpoint: string; p256dh: string; auth: string; rol: string }

export async function enviarPush(celular: Celular, mensaje: string, vapid: Vapid): Promise<Response> {
  const cuerpo = await cifrar(texto.encode(mensaje), celular.p256dh, celular.auth)
  const jwt = await firmaVapid(celular.endpoint, vapid.sujeto, vapid.publica, vapid.privada)
  return fetch(celular.endpoint, {
    method: 'POST',
    headers: {
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '86400',
      Urgency: 'high',
      Authorization: `vapid t=${jwt}, k=${vapid.publica}`,
    },
    body: new Uint8Array(cuerpo),
  })
}

// Genera un par de claves VAPID: la pública en formato "raw" y la privada como "d" del JWK
export async function nuevasClaves(): Promise<{ publica: string; privada: string }> {
  const par = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair
  const jwk = await crypto.subtle.exportKey('jwk', par.privateKey)
  const publica = aB64url(unir(new Uint8Array([4]), deB64url(jwk.x!), deB64url(jwk.y!)))
  return { publica, privada: jwk.d! }
}

const json = (datos: unknown, estado = 200) => new Response(JSON.stringify(datos), { status: estado, headers: { ...CORS, 'Content-Type': 'application/json' } })

export async function manejar(pedido: Request, env: (k: string) => string | undefined): Promise<Response> {
  if (pedido.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  const url = env('SUPABASE_URL')
  let secreta: string | undefined
  try {
    secreta = JSON.parse(env('SUPABASE_SECRET_KEYS') ?? '{}').default
  } catch {
    secreta = undefined
  }
  secreta ??= env('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !secreta) return json({ error: 'Falta la configuración de Supabase' }, 500)

  const cabeceras: Record<string, string> = { apikey: secreta, 'Content-Type': 'application/json' }
  if (secreta.startsWith('eyJ')) cabeceras.Authorization = `Bearer ${secreta}` // clave vieja (service_role)
  const rpc = async (nombre: string, cuerpo: unknown = {}) => {
    const r = await fetch(`${url}/rest/v1/rpc/${nombre}`, { method: 'POST', headers: cabeceras, body: JSON.stringify(cuerpo) })
    const datos = await r.json().catch(() => null)
    if (!r.ok) throw new Error(`${nombre}: ${JSON.stringify(datos)}`)
    return datos
  }

  // Claves: de los secrets, o de la base de datos (y si no hay, se crean una sola vez)
  let claves = { publica: env('VAPID_PUBLIC_KEY') ?? '', privada: env('VAPID_PRIVATE_KEY') ?? '' }
  try {
    if (!claves.publica || !claves.privada) {
      let [guardadas] = (await rpc('claves_push')) as { publica: string | null; privada: string | null }[]
      if (!guardadas?.publica || !guardadas.privada) {
        const nuevas = await nuevasClaves()
        await rpc('guardar_claves_push', { p_publica: nuevas.publica, p_privada: nuevas.privada })
        ;[guardadas] = await rpc('claves_push') // por si otra llamada las creó al mismo tiempo
      }
      claves = { publica: guardadas!.publica!, privada: guardadas!.privada! }
    }
  } catch (error) {
    return json({ error: String(error) }, 500)
  }
  const vapid: Vapid = { ...claves, sujeto: env('VAPID_SUBJECT') || pedido.headers.get('origin') || 'mailto:rincon@example.org' }

  // La app pide la clave pública para activar las notificaciones en un celular
  const pedidoJson = (await pedido.json().catch(() => ({}))) as { accion?: string; espera?: number }
  if (pedidoJson?.accion === 'clave') return json({ publica: vapid.publica })

  // Notificación de prueba a los celulares de quien la pide (desde Ajustes), con lo que respondió cada servicio
  if (pedidoJson?.accion === 'probar') {
    const token = (pedido.headers.get('authorization') ?? '').replace(/^Bearer /i, '')
    const u = await fetch(`${url}/auth/v1/user`, { headers: { apikey: secreta, Authorization: `Bearer ${token}` } })
    const usuario = u.ok ? ((await u.json()) as { id?: string }) : null
    if (!usuario?.id) return json({ error: 'Entrá a la app para probar las notificaciones.' }, 401)
    const m = await fetch(`${url}/rest/v1/miembros?select=rol&user_id=eq.${usuario.id}`, { headers: cabeceras })
    const [miembro] = ((await m.json()) ?? []) as { rol: string }[]
    if (!miembro) return json({ error: 'Esta cuenta no es del rincón.' }, 403)
    const s = await fetch(`${url}/rest/v1/suscripciones?select=endpoint,p256dh,auth,rol&rol=eq.${miembro.rol}`, { headers: cabeceras })
    const celulares = (await s.json()) as Celular[]
    if (!s.ok) return json({ error: celulares }, 500)
    // Unos segundos para que dé tiempo a salir de la app y ver si llega de verdad
    const espera = Math.min(Math.max(Number(pedidoJson.espera) || 0, 0), 20)
    if (espera) await new Promise((listo) => setTimeout(listo, espera * 1000))
    const resultados = []
    for (const c of celulares) {
      try {
        const res = await enviarPush(c, JSON.stringify({ id: 'prueba', titulo: '🔔 Notificación de prueba', cuerpo: 'Si ves esto, las notificaciones andan 💕', ruta: '/ajustes' }), vapid)
        const detalle = res.ok ? '' : (await res.text()).slice(0, 300)
        if (res.status === 404 || res.status === 410) {
          await fetch(`${url}/rest/v1/suscripciones?endpoint=eq.${encodeURIComponent(c.endpoint)}`, { method: 'DELETE', headers: cabeceras })
        }
        resultados.push({ servicio: new URL(c.endpoint).host, estado: res.status, detalle })
      } catch (error) {
        resultados.push({ servicio: new URL(c.endpoint).host, estado: 0, detalle: String(error) })
      }
    }
    return json({ resultados })
  }

  const r = await fetch(`${url}/rest/v1/rpc/tomar_avisos_pendientes`, { method: 'POST', headers: cabeceras, body: '{}' })
  const avisos = (await r.json()) as { id: string; para: string; titulo: string; cuerpo: string; ruta: string }[]
  if (!r.ok) return json({ error: avisos }, 500)
  if (!avisos.length) return json({ enviados: 0 })

  const para = [...new Set(avisos.map((a) => a.para))]
  const s = await fetch(`${url}/rest/v1/suscripciones?select=endpoint,p256dh,auth,rol&rol=in.(${para.join(',')})`, { headers: cabeceras })
  const celulares = (await s.json()) as Celular[]
  if (!s.ok) return json({ error: celulares }, 500)

  let enviados = 0
  const fallidos: { servicio: string; estado: number; detalle: string }[] = []
  for (const a of avisos) {
    for (const c of celulares.filter((x) => x.rol === a.para)) {
      try {
        const res = await enviarPush(c, JSON.stringify({ id: a.id, titulo: a.titulo, cuerpo: a.cuerpo, ruta: a.ruta }), vapid)
        if (res.status === 404 || res.status === 410) {
          // Ese celular ya no existe o desactivó las notificaciones
          await fetch(`${url}/rest/v1/suscripciones?endpoint=eq.${encodeURIComponent(c.endpoint)}`, { method: 'DELETE', headers: cabeceras })
        } else if (res.ok) {
          enviados++
        } else {
          const detalle = (await res.text()).slice(0, 300)
          fallidos.push({ servicio: new URL(c.endpoint).host, estado: res.status, detalle })
          console.error('No se pudo enviar', res.status, detalle)
        }
      } catch (error) {
        console.error(error)
      }
    }
  }
  return json(fallidos.length ? { enviados, fallidos } : { enviados })
}

// En Supabase (Deno) arranca el servidor; en las pruebas con Node no
if (typeof Deno !== 'undefined') Deno.serve((pedido) => manejar(pedido, (k) => Deno.env.get(k)))
