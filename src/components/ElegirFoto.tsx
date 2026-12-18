import { IconCamera, IconPhoto } from '@tabler/icons-react'
import { useState, type ChangeEvent } from 'react'
import { createPortal } from 'react-dom'
import { boton } from '../lib/estilos'
import { Camara } from './Camara'

const principal = `${boton} flex cursor-pointer items-center justify-center gap-2`
const secundario = 'flex cursor-pointer items-center justify-center gap-2 rounded-full border border-rosa bg-white px-4 py-2.5 text-rosa'
// En el celular el botón de cámara abre la del teléfono; en la compu usamos la cámara de la app
const tactil = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches

export function ElegirFoto({ textoCamara, textoGaleria, selfie, multiple, ocupado, alElegir }: {
  textoCamara: string
  textoGaleria: string
  selfie?: boolean
  multiple?: boolean
  ocupado?: boolean
  alElegir: (archivos: File[]) => void
}) {
  const [camara, setCamara] = useState(false)
  const camaraWeb = !tactil && !!navigator.mediaDevices?.getUserMedia
  const bloqueo = ocupado ? 'pointer-events-none opacity-60' : ''

  function elegir(e: ChangeEvent<HTMLInputElement>) {
    const archivos = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (archivos.length) alElegir(archivos)
  }

  return (
    <div className="grid grid-cols-2 gap-2">
      {tactil ? (
        <label className={`${principal} ${bloqueo}`}>
          <IconCamera size={20} aria-hidden />
          {textoCamara}
          <input type="file" accept="image/*" capture={selfie ? 'user' : 'environment'} className="sr-only" onChange={elegir} disabled={ocupado} />
        </label>
      ) : (
        camaraWeb && (
          <button type="button" className={`${principal} ${bloqueo}`} onClick={() => setCamara(true)}>
            <IconCamera size={20} aria-hidden />
            {textoCamara}
          </button>
        )
      )}
      <label className={`${secundario} ${bloqueo} ${!tactil && !camaraWeb ? 'col-span-2' : ''}`}>
        <IconPhoto size={20} aria-hidden />
        {textoGaleria}
        <input type="file" accept="image/*" multiple={multiple} className="sr-only" onChange={elegir} disabled={ocupado} />
      </label>
      {/* Va directo al body: dentro de una pantalla animada no ocuparía toda la pantalla */}
      {camara &&
        createPortal(
          <Camara
            selfie={selfie}
            alCerrar={() => setCamara(false)}
            alSacar={(foto) => {
              setCamara(false)
              alElegir([foto])
            }}
          />,
          document.body,
        )}
    </div>
  )
}

// Botón redondo de cámara (el del chat): en el celular abre la del teléfono; en la compu, la de la app
export function BotonCamara({ ocupado, className, alSacar }: { ocupado?: boolean; className: string; alSacar: (foto: File) => void }) {
  const [camara, setCamara] = useState(false)
  const camaraWeb = !tactil && !!navigator.mediaDevices?.getUserMedia
  if (!tactil && !camaraWeb) return null

  return (
    <>
      {tactil ? (
        <label className={`${className} cursor-pointer ${ocupado ? 'pointer-events-none opacity-50' : ''}`} aria-label="Sacar una foto">
          <IconCamera size={22} />
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            disabled={ocupado}
            onChange={(e) => {
              const foto = e.target.files?.[0]
              e.target.value = ''
              if (foto) alSacar(foto)
            }}
          />
        </label>
      ) : (
        <button type="button" className={`${className} disabled:opacity-50`} disabled={ocupado} onClick={() => setCamara(true)} aria-label="Sacar una foto">
          <IconCamera size={22} />
        </button>
      )}
      {camara &&
        createPortal(
          <Camara
            alCerrar={() => setCamara(false)}
            alSacar={(foto) => {
              setCamara(false)
              alSacar(foto)
            }}
          />,
          document.body,
        )}
    </>
  )
}
