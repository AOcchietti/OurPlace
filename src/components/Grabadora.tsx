import { IconMicrophone, IconPlayerStopFilled, IconTrash } from '@tabler/icons-react'
import { useEffect, useRef, useState } from 'react'
import { botonSuave } from '../lib/estilos'
import { sonar } from '../lib/sonidos'

const MAXIMO = 5 * 60 // segundos
// El iPhone graba en mp4 (AAC); Chrome y Android en webm (Opus). Se usa el primero que ande.
// Primero AAC: se escucha en cualquier celular (también en iPhone)
const formatos = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']

// Grabar con el micrófono. "terminar" devuelve el audio; "cancelar" lo descarta.
export function useGrabacion(maximo = MAXIMO) {
  const [grabando, setGrabando] = useState(false)
  const [segundos, setSegundos] = useState(0)
  const [problema, setProblema] = useState('')
  const grabadora = useRef<MediaRecorder | null>(null)
  const alTerminar = useRef<((a: Blob | null) => void) | null>(null)
  const reloj = useRef<number>(undefined)
  const puede = typeof window !== 'undefined' && 'MediaRecorder' in window && !!navigator.mediaDevices?.getUserMedia

  useEffect(() => () => {
    clearInterval(reloj.current)
    alTerminar.current = null
    grabadora.current?.stream.getTracks().forEach((t) => t.stop())
  }, [])

  // Arranca a grabar; cuando se corta (a mano o al llegar al máximo) llama a "listo" con el audio
  async function empezar(listo: (a: Blob | null) => void) {
    setProblema('')
    try {
      const flujo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      const tipo = formatos.find((f) => MediaRecorder.isTypeSupported(f))
      // Calidad de voz: unos 250 KB por minuto
      const r = new MediaRecorder(flujo, { ...(tipo ? { mimeType: tipo } : {}), audioBitsPerSecond: 32000 })
      const partes: Blob[] = []
      alTerminar.current = listo
      r.ondataavailable = (e) => e.data.size && partes.push(e.data)
      r.onstop = () => {
        flujo.getTracks().forEach((t) => t.stop())
        clearInterval(reloj.current)
        setGrabando(false)
        const audio = partes.length ? new Blob(partes, { type: r.mimeType || tipo || 'audio/mp4' }) : null
        alTerminar.current?.(audio)
        alTerminar.current = null
      }
      grabadora.current = r
      r.start(1000)
      sonar('grabar')
      setGrabando(true)
      setSegundos(0)
      const inicio = Date.now()
      reloj.current = window.setInterval(() => {
        const s = Math.floor((Date.now() - inicio) / 1000)
        setSegundos(s)
        if (s >= maximo) r.stop()
      }, 250)
    } catch {
      setProblema('No se pudo usar el micrófono. Fijate que la app tenga permiso.')
    }
  }
  const terminar = () => grabadora.current?.state === 'recording' && grabadora.current.stop()
  const cancelar = () => {
    alTerminar.current = null
    terminar()
  }
  const mmss = `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`
  return { puede, grabando, segundos, mmss, problema, empezar, terminar, cancelar }
}

// Grabar un audio con el micrófono, escucharlo y borrarlo para grabar otro
export function Grabadora({ audio, cambiar }: { audio: Blob | null; cambiar: (a: Blob | null) => void }) {
  const { puede, grabando, mmss, problema, empezar, terminar } = useGrabacion()
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!audio) return setUrl(null)
    const u = URL.createObjectURL(audio)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [audio])

  if (!puede) return <p className="text-xs text-suave">Este celular no deja grabar audios desde la app.</p>
  return (
    <div className="flex flex-col gap-2">
      {grabando ? (
        <button type="button" onClick={terminar} className="flex items-center justify-center gap-2 rounded-full bg-rosa px-4 py-2.5 text-white">
          <span className="latir size-2.5 rounded-full bg-white" aria-hidden /> Grabando {mmss} · tocá para terminar
          <IconPlayerStopFilled size={16} aria-hidden />
        </button>
      ) : url ? (
        <div className="flex items-center gap-2">
          <audio src={url} controls className="h-10 min-w-0 flex-1" />
          <button type="button" onClick={() => cambiar(null)} className="p-2 text-suave" aria-label="Borrar el audio"><IconTrash size={18} /></button>
        </div>
      ) : (
        <button type="button" onClick={() => empezar(cambiar)} className={`${botonSuave} flex items-center justify-center gap-1.5`}>
          <IconMicrophone size={16} aria-hidden /> Grabar un audio (hasta 5 minutos)
        </button>
      )}
      {problema && <p role="alert" className="text-xs text-rosa">{problema}</p>}
    </div>
  )
}
