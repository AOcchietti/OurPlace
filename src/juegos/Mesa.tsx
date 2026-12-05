import { useEffect, useRef, useState } from 'react'
import { CambiarRol } from '../components/CambiarRol'
import { Pantalla } from '../components/Pantalla'
import { datos, useLista } from '../lib/datos'
import { boton, botonSuave } from '../lib/estilos'
import { festejar } from '../lib/festejo'
import { useSesion } from '../lib/sesion'
import type { Resultado, Rol } from '../lib/tipos'
import { otro, type DefJuego, type Jugada } from './tipos'

type Modo = 'distancia' | 'local'

// Todo lo común de los juegos por turnos: a distancia (guardado) o en este celular
export function Mesa<E>({ def }: { def: DefJuego<E> }) {
  const { rol } = useSesion()
  const partidas = useLista('partidas')
  const perfiles = useLista('perfiles')
  const suyo = perfiles.lista.find((p) => p.rol !== rol)
  const nombreSuyo = suyo?.nombre ?? 'tu pareja'
  const [elegido, setElegido] = useState<Modo | null>(null)
  const modo: Modo = elegido ?? (suyo ? 'distancia' : 'local')
  const [preparando, setPreparando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState('')
  const [local, setLocal] = useState<Jugada<E> | null>(null)
  const compu = def.modoLocal === 'compu'

  // ---- a distancia ----
  const mias = partidas.lista.filter((p) => p.juego === def.juego)
  const actual = mias[0]
  const enCurso = actual && !actual.ganador ? actual : undefined
  const ganadas = (r: Resultado) => mias.filter((p) => p.ganador === r).length

  async function crear(j: Jugada<E>) {
    setPreparando(false)
    await partidas.hacer(() => datos.crearPartida({ juego: def.juego, estado: j.estado, turno: j.turno }, rol))
  }

  async function jugarDistancia(j: Jugada<E>) {
    if (!enCurso) return
    setOcupado(true)
    setAviso('')
    let guardada = true
    await partidas.hacer(async () => void (guardada = await datos.jugar(enCurso.id, j, rol)))
    setOcupado(false)
    if (!guardada) setAviso('Esa jugada no se guardó: ya no era tu turno.')
  }

  async function abandonar() {
    if (enCurso && confirm('¿Abandonar la partida? Gana la otra persona.')) await partidas.hacer(() => datos.terminarPartida(enCurso.id, otro(rol)))
  }

  // Festejo solo cuando la victoria pasa mientras mirás
  const visto = useRef<Record<string, Resultado | undefined>>({})
  useEffect(() => {
    if (!actual) return
    if (actual.id in visto.current && !visto.current[actual.id] && actual.ganador === rol) festejar('confeti')
    visto.current[actual.id] = actual.ganador
  }, [actual, rol])

  // ---- en este celular ----
  function nuevaLocal() {
    setAviso('')
    if (def.Preparar) setPreparando(true)
    else if (def.inicial) setLocal(def.inicial('autor', true))
  }
  function jugarLocal(j: Jugada<E>) {
    setLocal(j)
    if (j.ganador && (!compu || j.ganador === 'autor')) festejar('confeti')
  }
  useEffect(() => {
    if (!compu || !local || local.ganador || local.turno !== 'pareja' || !def.compu) return
    const reloj = setTimeout(() => setLocal(def.compu!(local.estado)), 750)
    return () => clearTimeout(reloj)
  }, [compu, local, def])

  // ---- quién se llama cómo y qué se muestra ----
  const distancia = modo === 'distancia'
  const nombre = (r: Rol) =>
    distancia ? (r === rol ? 'Vos' : nombreSuyo)
    : compu ? (r === 'autor' ? 'Vos' : 'La compu')
    : (def.nombresLocales?.[r] ?? (r === 'autor' ? 'Jugador 1' : 'Jugador 2'))
  const partida: Jugada<E> | null = distancia ? (actual ? { estado: actual.estado as E, turno: actual.turno, ganador: actual.ganador } : null) : local
  const yo: Rol = distancia ? rol : compu ? 'autor' : (partida?.turno ?? 'autor')
  const puedoJugar = !!partida && !partida.ganador && !ocupado && (distancia ? partida.turno === rol : compu ? partida.turno === 'autor' : true)

  let estadoTexto = ''
  if (partida?.ganador) {
    const g = partida.ganador
    estadoTexto = g === 'empate' ? 'Empate' : distancia ? (g === rol ? '¡Ganaste! 🏆' : `Ganó ${nombreSuyo}`)
      : compu ? (g === 'autor' ? '¡Le ganaste a la compu! 🏆' : 'Ganó la compu. ¿Otra?') : `¡Ganó ${nombre(g)}! 🏆`
  } else if (partida) {
    estadoTexto = distancia ? (partida.turno === rol ? 'Te toca' : `Le toca a ${nombreSuyo}`)
      : compu ? (partida.turno === 'autor' ? 'Te toca' : 'La compu está pensando…') : `Turno de ${nombre(partida.turno)}`
  }

  const Tablero = def.Tablero
  const Preparar = def.Preparar
  const pestaña = (m: Modo, texto: string) => (
    <button type="button" role="tab" aria-selected={modo === m} onClick={() => { setElegido(m); setPreparando(false); setAviso('') }}
      className={`flex-1 rounded-full py-2 text-sm transition-colors ${modo === m ? 'bg-white text-rosa shadow-sm' : 'text-suave'}`}>
      {texto}
    </button>
  )

  return (
    <Pantalla volver={{ a: '/juegos', texto: 'Juegos' }} antetitulo={def.lema} titulo={def.nombre}>
      <CambiarRol />
      <div role="tablist" className="flex rounded-full bg-rosa-claro/70 p-1">
        {pestaña('distancia', 'A distancia')}
        {pestaña('local', compu ? 'Contra la compu' : 'En este celular')}
      </div>
      {(partidas.error || aviso) && <p role="alert" className="text-sm text-rosa">{partidas.error || aviso}</p>}

      {distancia && !suyo && !partidas.cargando ? (
        <p className="rounded-2xl bg-white p-4 text-sm text-suave">
          Cuando las dos cuentas estén creadas van a poder jugar a distancia, cada uno desde su celular. Mientras, probá {compu ? 'contra la compu' : 'en este celular'}.
        </p>
      ) : preparando && Preparar ? (
        <Preparar yo={distancia ? rol : 'autor'} local={!distancia} alListo={(j) => (distancia ? crear(j) : (setPreparando(false), setLocal(j)))} />
      ) : (
        <>
          {partida && (
            <div className="flex items-baseline justify-between">
              <p aria-live="polite" className="font-titulo text-xl">{estadoTexto}</p>
              {distancia && mias.some((p) => p.ganador) && (
                <p className="text-xs text-suave">Vos {ganadas(rol)} · {nombreSuyo} {ganadas(otro(rol))}</p>
              )}
            </div>
          )}
          {partida && (
            <Tablero estado={partida.estado} turno={partida.turno} ganador={partida.ganador} yo={yo} puedoJugar={puedoJugar} local={!distancia}
              nombre={nombre} jugar={distancia ? jugarDistancia : jugarLocal} />
          )}
          {distancia ? (
            enCurso ? (
              <button className={botonSuave} onClick={abandonar}>Abandonar la partida</button>
            ) : (
              <button className={boton} onClick={() => (Preparar ? setPreparando(true) : def.inicial && crear(def.inicial(rol, false)))} disabled={partidas.cargando}>
                {actual ? 'Revancha' : `Desafiar a ${nombreSuyo}`}
              </button>
            )
          ) : (
            <button className={partida && !partida.ganador ? botonSuave : boton} onClick={nuevaLocal}>
              {partida ? 'Empezar de nuevo' : 'Empezar'}
            </button>
          )}
        </>
      )}
    </Pantalla>
  )
}
