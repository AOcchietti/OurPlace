import { useEffect, useRef, useState } from 'react'
import { CambiarRol } from '../components/CambiarRol'
import { Pantalla } from '../components/Pantalla'
import { datos, useLista } from '../lib/datos'
import { boton, botonSuave } from '../lib/estilos'
import { festejar } from '../lib/festejo'
import { useSesion } from '../lib/sesion'
import type { Resultado, Rol } from '../lib/tipos'
import { otro, type DefJuego, type Jugada, type Modo, type ModoLocal } from './tipos'

const titulos: Record<Modo, string> = { distancia: 'A distancia', mismo: 'En este celu', compu: 'Contra la compu' }

// Las partidas en este celular se guardan para poder salir y volver
const clave = (juego: string, modo: ModoLocal) => `rincon.mesa.${juego}.${modo}`
function leerLocal<E>(juego: string, modo: ModoLocal): Jugada<E> | null {
  try {
    const texto = localStorage.getItem(clave(juego, modo))
    return texto ? (JSON.parse(texto) as Jugada<E>) : null
  } catch {
    return null
  }
}
function guardarLocal<E>(juego: string, modo: ModoLocal, j: Jugada<E> | null) {
  try {
    if (j) localStorage.setItem(clave(juego, modo), JSON.stringify(j))
    else localStorage.removeItem(clave(juego, modo))
  } catch {
    // si no se puede guardar, la partida sigue igual mientras la pantalla esté abierta
  }
}
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms))

// Todo lo común de los juegos por turnos: a distancia (guardado en la nube) o en este celular
export function Mesa<E>({ def }: { def: DefJuego<E> }) {
  const { rol } = useSesion()
  const partidas = useLista('partidas')
  const perfiles = useLista('perfiles')
  const suyo = perfiles.lista.find((p) => p.rol !== rol)
  const nombreSuyo = suyo?.nombre ?? 'tu pareja'
  const [elegido, setElegido] = useState<Modo | null>(null)
  const modo: Modo = elegido ?? (suyo ? 'distancia' : def.modos[0])
  const [preparando, setPreparando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState('')
  const [locales, setLocales] = useState<Partial<Record<ModoLocal, Jugada<E> | null>>>(() =>
    Object.fromEntries(def.modos.map((m) => [m, leerLocal<E>(def.juego, m)])),
  )
  const distancia = modo === 'distancia'
  const compu = modo === 'compu'
  const local = distancia ? null : (locales[modo] ?? null)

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
  function ponerLocal(j: Jugada<E> | null) {
    if (distancia) return
    setLocales((l) => ({ ...l, [modo]: j }))
    guardarLocal(def.juego, modo, j)
  }
  function nuevaLocal() {
    setAviso('')
    if (def.Preparar) setPreparando(true)
    else if (def.inicial) ponerLocal(def.inicial('autor', modo))
  }
  function jugarLocal(j: Jugada<E>) {
    ponerLocal(j)
    if (j.ganador && (!compu || j.ganador === 'autor')) festejar('confeti')
  }

  // La compu piensa (puede tardar un poco: el ajedrez usa un motor de verdad)
  useEffect(() => {
    if (!compu || !local || local.ganador || local.turno !== 'pareja' || !def.compu) return
    let vigente = true
    const inicio = Date.now()
    ;(async () => {
      try {
        const j = await def.compu!(local.estado)
        const falta = 650 - (Date.now() - inicio)
        if (falta > 0) await esperar(falta)
        if (!vigente) return
        setLocales((l) => {
          guardarLocal(def.juego, 'compu', j)
          return { ...l, compu: j }
        })
      } catch {
        if (vigente) setAviso('La compu se trabó. Probá empezar de nuevo.')
      }
    })()
    return () => {
      vigente = false
    }
  }, [compu, local, def])

  // ---- acciones que no dependen del turno ----
  async function terminar(ganador: Resultado, estado: E) {
    if (distancia) {
      if (enCurso) await partidas.hacer(() => datos.terminarPartida(enCurso.id, ganador, estado))
    } else if (local && !local.ganador) jugarLocal({ ...local, estado, ganador })
  }
  async function listo(barcos: number[][]) {
    if (distancia) {
      if (enCurso) await partidas.hacer(() => datos.flotaLista(enCurso.id, barcos, rol))
    } else if (local && def.unir) ponerLocal(def.unir(local.estado, local.turno, 'autor', barcos))
  }

  // ---- quién se llama cómo y qué se muestra ----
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
    estadoTexto = def.texto?.(partida.estado, yo, modo, nombre) ?? (
      distancia ? (partida.turno === rol ? 'Te toca' : `Le toca a ${nombreSuyo}`)
      : compu ? (partida.turno === 'autor' ? 'Te toca' : 'La compu está pensando…') : `Turno de ${nombre(partida.turno)}`)
  }

  const Tablero = def.Tablero
  const Preparar = def.Preparar
  const modos: Modo[] = ['distancia', ...def.modos]
  const pestaña = (m: Modo) => (
    <button key={m} type="button" role="tab" aria-selected={modo === m} onClick={() => { setElegido(m); setPreparando(false); setAviso('') }}
      className={`flex-1 rounded-full py-2 transition-colors ${modos.length > 2 ? 'text-[13px]' : 'text-sm'} ${modo === m ? 'bg-white text-rosa shadow-sm' : 'text-suave'}`}>
      {titulos[m]}
    </button>
  )
  const textoLocal = def.modos.includes('compu') ? 'contra la compu' : 'en este celular'

  return (
    <Pantalla volver={{ a: '/juegos', texto: 'Juegos' }} antetitulo={def.lema} titulo={def.nombre}>
      <CambiarRol />
      <div role="tablist" className="flex rounded-full bg-rosa-claro/70 p-1">
        {modos.map(pestaña)}
      </div>
      {(partidas.error || aviso) && <p role="alert" className="text-sm text-rosa">{partidas.error || aviso}</p>}

      {distancia && !suyo && !partidas.cargando ? (
        <p className="rounded-2xl bg-white p-4 text-sm text-suave">
          Cuando las dos cuentas estén creadas van a poder jugar a distancia, cada uno desde su celular. Mientras, probá {textoLocal}.
        </p>
      ) : preparando && Preparar ? (
        <>
          <Preparar key={modo} yo={distancia ? rol : 'autor'} modo={modo} nombre={nombre}
            alListo={(j) => (distancia ? crear(j) : (setPreparando(false), ponerLocal(j)))} />
          {partida && (
            <button type="button" className="text-sm text-suave underline" onClick={() => setPreparando(false)}>Volver a la partida</button>
          )}
        </>
      ) : (
        <>
          {partida && (
            <div className="flex items-baseline justify-between gap-2">
              <p aria-live="polite" className="font-titulo text-xl">{estadoTexto}</p>
              {distancia && mias.some((p) => p.ganador) && (
                <p className="shrink-0 text-xs text-suave">Vos {ganadas(rol)} · {nombreSuyo} {ganadas(otro(rol))}</p>
              )}
            </div>
          )}
          {partida && (
            <Tablero estado={partida.estado} turno={partida.turno} ganador={partida.ganador} yo={yo} puedoJugar={puedoJugar}
              modo={modo} local={!distancia} nombre={nombre} jugar={distancia ? jugarDistancia : jugarLocal} terminar={terminar} listo={listo} />
          )}
          {distancia ? (
            enCurso ? (
              <button className={botonSuave} onClick={abandonar}>Abandonar la partida</button>
            ) : (
              <button className={boton} onClick={() => (Preparar ? setPreparando(true) : def.inicial && crear(def.inicial(rol, 'distancia')))} disabled={partidas.cargando}>
                {actual ? 'Revancha' : `Desafiar a ${nombreSuyo}`}
              </button>
            )
          ) : (
            <button className={partida && !partida.ganador ? botonSuave : boton} onClick={nuevaLocal}>
              {partida ? (partida.ganador ? 'Jugar otra' : 'Empezar de nuevo') : 'Empezar'}
            </button>
          )}
        </>
      )}
    </Pantalla>
  )
}
