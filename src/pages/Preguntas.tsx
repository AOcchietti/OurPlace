import { Pantalla } from '../components/Pantalla'
import { Pregunta } from '../components/Pregunta'
import { datos, useLista } from '../lib/datos'
import { useSesion } from '../lib/sesion'

// Todas las preguntas que ya salieron, con lo que respondió cada uno
export function Preguntas() {
  const { rol } = useSesion()
  const preguntas = useLista('preguntas')
  const perfiles = useLista('perfiles')
  const nombreSuyo = perfiles.lista.find((p) => p.rol !== rol)?.nombre ?? 'tu pareja'

  return (
    <Pantalla volver={{ a: '/', texto: 'Inicio' }} antetitulo="Para conocernos más" titulo="Preguntas del día">
      {preguntas.error && <p role="alert" className="text-sm text-rosa">{preguntas.error}</p>}
      {!preguntas.cargando && !preguntas.lista.length && <p className="text-sm text-suave">Todavía no salió ninguna pregunta.</p>}
      {preguntas.lista.map((p) => (
        <Pregunta key={p.fecha} p={p} rol={rol} nombreSuyo={nombreSuyo} conFecha
          responder={(texto) => preguntas.hacer(() => datos.responder(p.fecha, texto, rol))} />
      ))}
    </Pantalla>
  )
}
