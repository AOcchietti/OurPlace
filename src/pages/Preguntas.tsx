import { useEffect } from 'react'
import { Pantalla } from '../components/Pantalla'
import { Pregunta } from '../components/Pregunta'
import { datos, useLista } from '../lib/datos'
import { marcarVistas } from '../lib/preguntasVistas'
import { useSesion } from '../lib/sesion'
import { otro } from '../juegos/tipos'
import { usePerfiles } from '../lib/perfiles'

// Todas las preguntas que ya salieron, con lo que respondió cada uno
export function Preguntas() {
  const { rol } = useSesion()
  const preguntas = useLista('preguntas')
  const perfiles = usePerfiles()
  const nombreSuyo = perfiles.lista.find((p) => p.rol !== rol)?.nombre ?? 'tu pareja'
  // Las que ya tienen las dos respuestas quedan vistas: no vuelven a aparecer en el inicio
  const completas = preguntas.lista.filter((p) => p.respuestas[rol] && p.respuestas[otro(rol)]).map((p) => p.fecha).join(',')
  useEffect(() => marcarVistas(completas ? completas.split(',') : []), [completas])

  return (
    <Pantalla volver={{ a: '/', texto: 'Inicio' }} antetitulo="Para conocernos más" titulo="Preguntas del día">
      {/* Las sin responder van primero */}
      {preguntas.error && <p role="alert" className="text-sm text-rosa">{preguntas.error}</p>}
      {!preguntas.cargando && !preguntas.lista.length && <p className="legible text-sm text-suave">Todavía no salió ninguna pregunta.</p>}
      {[...preguntas.lista].sort((a, b) => Number(!!a.respuestas[rol]) - Number(!!b.respuestas[rol])).map((p) => (
        <Pregunta key={p.fecha} p={p} rol={rol} nombreSuyo={nombreSuyo} conFecha
          responder={(texto) => preguntas.hacer(() => datos.responder(p.fecha, texto, rol))} />
      ))}
    </Pantalla>
  )
}
