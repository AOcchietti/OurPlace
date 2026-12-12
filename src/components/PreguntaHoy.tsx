import { IconMessageCircleHeart } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { otro } from '../juegos/tipos'
import { datos, useLista } from '../lib/datos'
import { aTexto } from '../lib/fechas'
import { marcarVistas, preguntasVistas } from '../lib/preguntasVistas'
import { useSesion } from '../lib/sesion'
import { supabase } from '../lib/supabase'
import { Fila } from './Fila'
import { Pregunta } from './Pregunta'

let pedidoAviso = false

// En el inicio la pregunta aparece solo cuando hay algo que hacer:
// - la de hoy, mientras no la respondiste (y se queda en pantalla un rato después de responder)
// - una sola vez cuando ya respondieron los dos, para ver qué puso el otro
// - si quedaron anteriores sin responder, una fila que lleva a la lista
// Todo lo demás está en "Preguntas del día" del menú.
export function PreguntaHoy({ nombreSuyo }: { nombreSuyo: string }) {
  const { rol } = useSesion()
  const preguntas = useLista('preguntas')
  const [fijada, setFijada] = useState<string | null>(null)
  const hoy = aTexto(new Date())
  const deHoy = preguntas.lista.find((p) => p.fecha === hoy)
  const atrasadas = preguntas.lista.filter((p) => p.fecha !== hoy && !p.respuestas[rol]).length
  const completa = !!deHoy?.respuestas[rol] && !!deHoy.respuestas[otro(rol)]

  // Si la pregunta salió y nadie mandó la notificación todavía, que salga ahora
  useEffect(() => {
    if (!preguntas.cargando && supabase && !pedidoAviso) {
      pedidoAviso = true
      datos.avisar()
    }
  }, [preguntas.cargando])

  // Ya respondieron los dos: se muestra esta vez y queda vista
  useEffect(() => {
    if (deHoy && completa && !preguntasVistas().has(deHoy.fecha)) {
      setFijada(deHoy.fecha)
      marcarVistas([deHoy.fecha])
    }
  }, [deHoy, completa])

  if (preguntas.cargando) return null
  const mostrarHoy = deHoy && (!deHoy.respuestas[rol] || fijada === deHoy.fecha)
  if (!mostrarHoy && !atrasadas) return null
  return (
    <section className="flex flex-col gap-2" aria-label="Pregunta del día">
      {preguntas.error && <p role="alert" className="text-sm text-rosa">{preguntas.error}</p>}
      {mostrarHoy && (
        <Pregunta p={deHoy} rol={rol} nombreSuyo={nombreSuyo}
          responder={async (texto) => {
            const bien = await preguntas.hacer(() => datos.responder(deHoy.fecha, texto, rol))
            if (bien) setFijada(deHoy.fecha) // que no desaparezca de golpe
            return bien
          }} />
      )}
      {atrasadas > 0 && (
        <Link to="/preguntas">
          <Fila icono={<IconMessageCircleHeart size={20} />} color="bg-rosa-claro text-rosa" titulo="Preguntas sin responder"
            detalle={atrasadas === 1 ? 'Te quedó 1 de otro día' : `Te quedaron ${atrasadas} de otros días`} />
        </Link>
      )}
    </section>
  )
}
