import { IconLock, IconMessageCircleHeart } from '@tabler/icons-react'
import { useState } from 'react'
import { boton, campo, tarjeta } from '../lib/estilos'
import { fechaLarga } from '../lib/fechas'
import { TEMAS } from '../lib/preguntas'
import { otro } from '../juegos/tipos'
import { sonar } from '../lib/sonidos'
import type { PreguntaDia, Rol } from '../lib/tipos'

// Una pregunta con las dos respuestas. La del otro se ve recién cuando respondiste la tuya.
export function Pregunta({ p, rol, nombreSuyo, responder, conFecha }: {
  p: PreguntaDia
  rol: Rol
  nombreSuyo: string
  responder: (texto: string) => Promise<boolean>
  conFecha?: boolean
}) {
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const mia = p.respuestas[rol]
  const suya = p.respuestas[otro(rol)]
  const suyaLista = p.respondio[otro(rol)]

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (!texto.trim()) return
    setEnviando(true)
    if (await responder(texto.trim())) {
      sonar('enviar')
      setTexto('')
    }
    setEnviando(false)
  }

  return (
    <article className={`${tarjeta} flex flex-col gap-3`}>
      <div className="flex items-center justify-between gap-2 text-xs text-suave">
        <span className="flex items-center gap-1.5 text-rosa">
          <IconMessageCircleHeart size={16} aria-hidden /> {conFecha ? fechaLarga(p.fecha) : 'Pregunta del día'}
        </span>
        <span className="rounded-full bg-rosa-claro/70 px-2 py-0.5">{TEMAS[p.tema] ?? p.tema}</span>
      </div>
      <p className="font-titulo text-lg leading-snug">{p.texto}</p>

      {mia ? (
        <div className="flex flex-col gap-2 text-sm">
          <p className="rounded-xl bg-rosa-claro/50 p-3"><span className="mb-0.5 block text-xs text-suave">Vos</span>{mia}</p>
          {suya ? (
            <p className="aparecer-rapido rounded-xl bg-salvia-claro p-3"><span className="mb-0.5 block text-xs text-suave">{nombreSuyo}</span>{suya}</p>
          ) : (
            <p className="text-suave">Esperando lo que responda {nombreSuyo}…</p>
          )}
        </div>
      ) : (
        <form onSubmit={enviar} className="flex flex-col gap-2">
          {suyaLista && (
            <p className="flex items-center gap-1.5 text-sm text-rosa">
              <IconLock size={15} aria-hidden /> {nombreSuyo} ya respondió. Respondé para ver qué puso.
            </p>
          )}
          <label className="sr-only" htmlFor={`respuesta-${p.fecha}`}>Tu respuesta</label>
          <textarea id={`respuesta-${p.fecha}`} className={`${campo} min-h-20`} value={texto} onChange={(e) => setTexto(e.target.value)}
            maxLength={2000} placeholder="Tu respuesta, con total sinceridad…" />
          <button type="submit" className={boton} disabled={enviando || !texto.trim()}>{enviando ? 'Mandando…' : 'Responder'}</button>
          <p className="text-center text-xs text-suave">Una vez que la mandás, queda. Pensala bien. 😉</p>
        </form>
      )}
    </article>
  )
}
