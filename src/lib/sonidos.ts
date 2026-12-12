// Todos los sonidos de la app, generados en el momento (no hay archivos de audio).
// Comparten la misma paleta: notas suaves de la escala de do, tipo marimba y campanita.
import { preferencias } from './preferencias'

type Onda = OscillatorType
type Ctx = BaseAudioContext
let ctx: AudioContext | null = null
let salida: GainNode | null = null

function audio(): AudioContext | null {
  if (!preferencias().sonido) return null
  try {
    if (!ctx) {
      const Clase = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Clase) return null
      ctx = new Clase()
      salida = ctx.createGain()
      salida.connect(ctx.destination)
    }
    if (ctx.state === 'suspended') void ctx.resume()
    salida!.gain.value = preferencias().volumen
    return ctx
  } catch {
    return null
  }
}

// Una nota con ataque cortito y caída suave. "hasta" hace que la nota se deslice a otra frecuencia.
function nota(c: Ctx, frec: number, desde: number, dur: number, vol = 0.15, onda: Onda = 'sine', hasta?: number) {
  const t = c.currentTime + desde
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = onda
  osc.frequency.setValueAtTime(frec, t)
  if (hasta) osc.frequency.exponentialRampToValueAtTime(hasta, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(g).connect(salida!)
  osc.start(t)
  osc.stop(t + dur + 0.05)
}

// Campanita: la nota más un armónico agudo
function campana(c: Ctx, frec: number, desde: number, dur = 0.6, vol = 0.12) {
  nota(c, frec, desde, dur, vol, 'sine')
  nota(c, frec * 2.76, desde, dur * 0.5, vol * 0.25, 'sine')
}

// Golpe seco: arranca de golpe (sin ataque) y se apaga enseguida. Para plástico, madera, etc.
function golpe(c: Ctx, frec: number, desde: number, dur: number, vol: number) {
  const t = c.currentTime + desde
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.frequency.setValueAtTime(frec, t)
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(g).connect(salida!)
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

// Burbuja: un tono que sube muy rápido. Es el "plop" típico del agua.
function burbuja(c: Ctx, desde: number, frec: number, vol: number, dur = 0.06) {
  nota(c, frec, desde, dur, vol, 'sine', frec * 2.3)
}

// Ficha de plástico duro chocando: un clic y unos tonos agudos que duran nada
function plastico(c: Ctx, desde: number, vol: number, tono: number) {
  ruido(c, desde, 0.012, vol * 0.8, 'highpass', 2600)
  const modos: [number, number, number][] = [[1870, 1, 0.055], [2760, 0.6, 0.04], [4150, 0.35, 0.028], [5900, 0.18, 0.018], [640, 0.45, 0.035]]
  for (const [f, v, d] of modos) golpe(c, f * tono, desde, d, vol * v)
}

// Ruido filtrado: agua, golpes, papel
function ruido(c: Ctx, desde: number, dur: number, vol: number, tipo: BiquadFilterType, frec: number, hasta?: number) {
  const t = c.currentTime + desde
  const largo = Math.ceil(c.sampleRate * dur)
  const buffer = c.createBuffer(1, largo, c.sampleRate)
  const datos = buffer.getChannelData(0)
  for (let i = 0; i < largo; i++) datos[i] = Math.random() * 2 - 1
  const fuente = c.createBufferSource()
  fuente.buffer = buffer
  const filtro = c.createBiquadFilter()
  filtro.type = tipo
  filtro.frequency.setValueAtTime(frec, t)
  if (hasta) filtro.frequency.exponentialRampToValueAtTime(hasta, t + dur)
  const g = c.createGain()
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  fuente.connect(filtro).connect(g).connect(salida!)
  fuente.start(t)
  fuente.stop(t + dur)
}

const DO = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760]
const alAzar = () => DO[Math.floor(Math.random() * DO.length)]

const sonidos = {
  toque: (c: Ctx) => nota(c, 1400, 0, 0.035, 0.035, 'triangle'),
  enviar: (c: Ctx) => nota(c, 520, 0, 0.12, 0.12, 'sine', 980),
  exito: (c: Ctx) => {
    ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) => campana(c, f, i * 0.09, 0.5, 0.11))
    ;[1567.98, 2093].forEach((f, i) => nota(c, f, 0.4 + i * 0.07, 0.25, 0.04))
  },
  derrota: (c: Ctx) => [392, 329.63, 261.63].forEach((f, i) => nota(c, f, i * 0.15, 0.35, 0.1, 'triangle')),
  par: (c: Ctx) => [1318.51, 1760].forEach((f, i) => campana(c, f, i * 0.07, 0.35, 0.09)),
  voltear: (c: Ctx) => ruido(c, 0, 0.09, 0.08, 'bandpass', 2600, 1400),
  // La ficha cae, choca y rebota dos veces, cada vez más bajito
  ficha: (c: Ctx) => {
    const tono = 0.94 + Math.random() * 0.12
    plastico(c, 0, 0.25, tono)
    plastico(c, 0.058, 0.11, tono * 1.02)
    plastico(c, 0.1, 0.045, tono * 1.03)
  },
  // El tiro cae al agua: golpe, salpicón y burbujitas que suben
  agua: (c: Ctx) => {
    ruido(c, 0, 0.1, 0.22, 'lowpass', 1600, 350)
    burbuja(c, 0.004, 300, 0.24, 0.1)
    ruido(c, 0.015, 0.5, 0.1, 'bandpass', 3400, 800)
    for (let i = 0; i < 8; i++) burbuja(c, 0.07 + Math.random() * 0.45, 480 + Math.random() * 1000, 0.035 + Math.random() * 0.045, 0.035 + Math.random() * 0.04)
  },
  // Mensaje del chat: un "plop" y una campanita
  mensaje: (c: Ctx) => {
    burbuja(c, 0, 620, 0.13, 0.07)
    campana(c, 1318.51, 0.06, 0.4, 0.07)
  },
  tocado: (c: Ctx) => {
    ruido(c, 0, 0.4, 0.3, 'lowpass', 700, 120)
    nota(c, 95, 0, 0.45, 0.35, 'sine', 40)
  },
  hundido: (c: Ctx) => {
    ruido(c, 0, 0.6, 0.32, 'lowpass', 800, 90)
    nota(c, 110, 0, 0.7, 0.35, 'sine', 35)
    ;[392, 311.13, 261.63].forEach((f, i) => nota(c, f, 0.25 + i * 0.12, 0.3, 0.07, 'triangle'))
  },
  movimiento: (c: Ctx) => {
    nota(c, 760, 0, 0.06, 0.09, 'triangle', 520)
    ruido(c, 0, 0.03, 0.06, 'bandpass', 2200)
  },
  captura: (c: Ctx) => {
    sonidos.movimiento(c)
    nota(c, 600, 0.07, 0.08, 0.1, 'triangle', 380)
    ruido(c, 0.07, 0.05, 0.08, 'bandpass', 1500)
  },
  jaque: (c: Ctx) => [880, 1174.66].forEach((f, i) => nota(c, f, i * 0.1, 0.18, 0.09, 'triangle')),
  tic: (c: Ctx) => nota(c, 2000, 0, 0.03, 0.05),
  ruleta: (c: Ctx) => nota(c, 1500 + Math.random() * 700, 0, 0.025, 0.03, 'triangle'),
  basta: (c: Ctx) => {
    nota(c, 900, 0, 0.22, 0.12, 'triangle', 1500)
    nota(c, 1500, 0.22, 0.3, 0.1, 'triangle', 1200)
  },
  notificacion: (c: Ctx) => [783.99, 1046.5, 1318.51].forEach((f, i) => campana(c, f, i * 0.13, 0.7, 0.12)),
  romper: (c: Ctx) => {
    ruido(c, 0, 0.25, 0.22, 'highpass', 2400)
    ruido(c, 0.04, 0.15, 0.12, 'bandpass', 900)
    for (let i = 0; i < 6; i++) nota(c, alAzar() * 2, 0.15 + i * 0.07, 0.25, 0.05)
  },
  festejo: (c: Ctx) => {
    for (let i = 0; i < 7; i++) campana(c, alAzar(), i * 0.08, 0.5, 0.06)
  },
  error: (c: Ctx) => nota(c, 220, 0, 0.16, 0.07, 'triangle', 180),
  grabar: (c: Ctx) => campana(c, 1046.5, 0, 0.3, 0.1),
}

export type Sonido = keyof typeof sonidos

export function sonar(cual: Sonido) {
  const c = audio()
  if (!c || !salida) return
  try {
    sonidos[cual](c)
  } catch {
    // sin sonido no pasa nada
  }
}

// Para probar los sonidos sin parlantes: los "graba" en memoria
export async function grabarSonido(cual: Sonido, segundos = 1.2): Promise<AudioBuffer> {
  const sinConexion = new OfflineAudioContext(1, Math.ceil(44100 * segundos), 44100)
  const antes = salida
  salida = sinConexion.createGain()
  salida.connect(sinConexion.destination)
  try {
    sonidos[cual](sinConexion)
  } finally {
    salida = antes
  }
  return sinConexion.startRendering()
}

// Toquecito suave en cualquier botón o enlace (salvo los que tienen su propio sonido).
// Además "despierta" el audio, que en el iPhone solo arranca después de tocar la pantalla.
export function prepararSonidos() {
  document.addEventListener(
    'pointerdown',
    (e) => {
      const el = e.target as HTMLElement | null
      if (!el?.closest) return
      if (el.closest('[data-sin-toque]')) return void audio()
      if (el.closest('button, a, [role="tab"], [role="radio"], input[type="checkbox"], summary')) sonar('toque')
      else audio()
    },
    { capture: true, passive: true },
  )
}
