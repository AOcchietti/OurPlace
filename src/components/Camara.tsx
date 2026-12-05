import { IconCameraRotate, IconCheck, IconRefresh, IconX } from '@tabler/icons-react'
import { useEffect, useRef, useState } from 'react'

// Cámara dentro de la app, para la compu (en el celular se abre la cámara del teléfono)
export function Camara({ selfie, alSacar, alCerrar }: { selfie?: boolean; alSacar: (foto: File) => void; alCerrar: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [modo, setModo] = useState<'user' | 'environment'>(selfie ? 'user' : 'environment')
  const [varias, setVarias] = useState(false)
  const [error, setError] = useState('')
  const [tomada, setTomada] = useState<{ url: string; foto: File } | null>(null)
  const espejo = modo === 'user'

  useEffect(() => {
    let vigente = true
    let flujo: MediaStream | undefined
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: modo, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      .then(async (f) => {
        if (!vigente) return f.getTracks().forEach((t) => t.stop())
        flujo = f
        if (video.current) video.current.srcObject = f
        const dispositivos = await navigator.mediaDevices.enumerateDevices()
        if (vigente) setVarias(dispositivos.filter((x) => x.kind === 'videoinput').length > 1)
      })
      .catch(() => vigente && setError('No pudimos abrir la cámara. Fijate que la app tenga permiso para usarla.'))
    return () => {
      vigente = false
      flujo?.getTracks().forEach((t) => t.stop())
    }
  }, [modo])

  useEffect(() => () => void (tomada && URL.revokeObjectURL(tomada.url)), [tomada])

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && alCerrar()
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [alCerrar])

  function sacar() {
    const v = video.current
    if (!v?.videoWidth) return
    const lienzo = document.createElement('canvas')
    lienzo.width = v.videoWidth
    lienzo.height = v.videoHeight
    const ctx = lienzo.getContext('2d')!
    if (espejo) {
      // Se guarda tal cual se ve en pantalla
      ctx.translate(lienzo.width, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(v, 0, 0)
    lienzo.toBlob(
      (b) => b && setTomada({ url: URL.createObjectURL(b), foto: new File([b], `foto-${Date.now()}.jpg`, { type: 'image/jpeg' }) }),
      'image/jpeg',
      0.92,
    )
  }

  const redondo = 'flex size-12 items-center justify-center rounded-full bg-white/15 text-white'

  return (
    <div role="dialog" aria-modal="true" aria-label="Cámara" className="fixed inset-0 z-40 flex flex-col bg-black pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <div className="relative min-h-0 flex-1">
        {/* El video queda siempre montado para no perder la cámara al tocar "Repetir" */}
        <video ref={video} autoPlay playsInline muted className={`size-full object-contain ${espejo ? '-scale-x-100' : ''} ${tomada || error ? 'invisible' : ''}`} />
        {tomada && <img src={tomada.url} alt="La foto que sacaste" className="absolute inset-0 size-full bg-black object-contain" />}
        {error && <p role="alert" className="absolute inset-0 flex items-center justify-center p-8 text-center text-white">{error}</p>}
      </div>
      <div className="flex items-center justify-around p-5">
        {tomada ? (
          <>
            <button type="button" className={redondo} onClick={() => setTomada(null)} aria-label="Repetir"><IconRefresh size={22} /></button>
            <button type="button" className="flex items-center gap-2 rounded-full bg-white px-6 py-3 text-tinta" onClick={() => alSacar(tomada.foto)}>
              <IconCheck size={20} aria-hidden /> Usar foto
            </button>
            <button type="button" className={redondo} onClick={alCerrar} aria-label="Cerrar cámara"><IconX size={22} /></button>
          </>
        ) : (
          <>
            <button type="button" className={redondo} onClick={alCerrar} aria-label="Cerrar cámara"><IconX size={22} /></button>
            <button type="button" onClick={sacar} disabled={!!error} aria-label="Sacar foto" className="size-18 rounded-full border-4 border-white bg-white/30 transition active:scale-90 disabled:opacity-40" />
            <button type="button" className={`${redondo} ${varias ? '' : 'invisible'}`} onClick={() => setModo(espejo ? 'environment' : 'user')} aria-label="Cambiar de cámara">
              <IconCameraRotate size={22} />
            </button>
          </>
        )}
      </div>
    </div>
  )
}
