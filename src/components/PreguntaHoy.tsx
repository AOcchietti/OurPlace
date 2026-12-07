import { IconMessageCircleHeart } from '@tabler/icons-react'
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { datos, useLista } from '../lib/datos'
import { tarjeta } from '../lib/estilos'
import { aTexto } from '../lib/fechas'
import { useSesion } from '../lib/sesion'
import { supabase } from '../lib/supabase'
import { Pregunta } from './Pregunta'

let pedidoAviso = false

// La tarjeta del Inicio: la pregunta de hoy, o cuándo llega
export function PreguntaHoy({ nombreSuyo, hayPareja }: { nombreSuyo: string; hayPareja: boolean }) {
  const { rol } = useSesion()
  const preguntas = useLista('preguntas')
  const hoy = aTexto(new Date())
  const deHoy = preguntas.lista.find((p) => p.fecha === hoy)
  const pendientes = preguntas.lista.filter((p) => p.fecha !== hoy && !p.respuestas[rol]).length

  // Si la pregunta salió y nadie mandó la notificación todavía, que salga ahora
  useEffect(() => {
    if (!preguntas.cargando && supabase && !pedidoAviso) {
      pedidoAviso = true
      datos.avisar()
    }
  }, [preguntas.cargando])

  if (preguntas.cargando) return null
  if (supabase && !hayPareja && !preguntas.lista.length)
    return (
      <div className={`${tarjeta} flex items-start gap-3 text-sm text-suave`}>
        <IconMessageCircleHeart size={22} className="shrink-0 text-rosa" aria-hidden />
        <p>Cuando estén las dos cuentas, cada día les va a llegar una pregunta para responder los dos. La respuesta del otro se ve recién cuando respondés la tuya.</p>
      </div>
    )

  return (
    <section className="flex flex-col gap-2" aria-label="Pregunta del día">
      {preguntas.error && <p role="alert" className="text-sm text-rosa">{preguntas.error}</p>}
      {deHoy ? (
        <Pregunta p={deHoy} rol={rol} nombreSuyo={nombreSuyo} responder={(texto) => preguntas.hacer(() => datos.responder(deHoy.fecha, texto, rol))} />
      ) : (
        <div className={`${tarjeta} flex items-start gap-3 text-sm`}>
          <IconMessageCircleHeart size={22} className="shrink-0 text-rosa" aria-hidden />
          <p className="text-suave">
            {new Date().getHours() < 22
              ? 'La pregunta de hoy llega en algún momento entre las 10 y las 22. Cuando salga, te llega un aviso. 👀'
              : 'Hoy no hubo pregunta. Mañana sí, entre las 10 y las 22.'}
          </p>
        </div>
      )}
      {preguntas.lista.some((p) => p.fecha !== hoy) && (
        <Link to="/preguntas" className="self-end text-sm text-rosa underline">
          {pendientes ? `Ver las anteriores (${pendientes} sin responder)` : 'Ver las anteriores'}
        </Link>
      )}
    </section>
  )
}
