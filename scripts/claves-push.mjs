// Genera las claves para las notificaciones al celular (VAPID). Se usa una sola vez:
//   npm run claves-push
const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
const jwk = await crypto.subtle.exportKey('jwk', par.privateKey)
const publica = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]).toString('base64url')

console.log(`
1) En tu archivo .env.local y en Vercel (Settings > Environment Variables):

VITE_VAPID_PUBLIC_KEY=${publica}

2) En Supabase > Edge Functions > Secrets (dos secrets):

VAPID_PUBLIC_KEY=${publica}
VAPID_PRIVATE_KEY=${jwk.d}

La privada (VAPID_PRIVATE_KEY) no la compartas con nadie ni la subas a GitHub.
`)
