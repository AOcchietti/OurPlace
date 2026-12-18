import { useEffect, useRef, useState } from 'react'
import { CambiarRol } from '../components/CambiarRol'
import { Pantalla } from '../components/Pantalla'
import { datos, useLista } from '../lib/datos'
import { boton, botonSuave } from '../lib/estilos'
import { festejar } from '../lib/festejo'
import { sonar } from '../lib/sonidos'
import { useSesion } from '../lib/sesion'
import type { Resultado, Rol } from '../lib/tipos'
import { otro, type DefJuego, type Jugada, type Modo, type ModoLocal } from './tipos'
import { usePerfiles } from '../lib/perfiles'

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
// Las partidas locales llevan un número para que cada partida nueva arranque con el tablero limpio
type Local<E> = Jugada<E> & { creada?: number }

// Todo lo común de los juegos: a distancia (guardado en la nube), en este celular o contra la compu
export function Mesa<E>({ def }: { def: DefJuego<E> }) {
  const { rol } = useSesion()
  const partidas = useLista('partidas')
  const perfiles = usePerfiles()
  const suyo = perfiles.lista.find((p) => p.rol !== rol)
  const mio = perfiles.lista.find((p) => p.rol === rol)
  const nombreSuyo = suyo?.nombre ?? 'tu pareja'
  const [elegido, setElegido] = useState<Modo | null>(null)
  const modo: Modo = elegido ?? (suyo ? 'distancia' : def.modos[0])
  const [preparando, setPreparando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState('')
  const [locales, setLocales] = useState<Partial<Record<ModoLocal, Local<E> | null>>>(() =>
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

  async function rendirse() {
    if (enCurso && confirm(`¿Te rendís? Gana ${nombreSuyo} y cuenta para el podio.`))
      await partidas.hacer(() => datos.terminarPartida(enCurso.id, otro(rol), { ...(enCurso.estado as object), fin: 'abandono' }))
  }
  async function anular() {
    if (enCurso && confirm(def.cooperativo ? '¿Dejar esta ronda sin terminar?' : '¿Anular la partida? Queda sin ganador y no cuenta para el podio.'))
      await partidas.hacer(() => datos.terminarPartida(enCurso.id, 'anulada'))
  }

  // Festejo solo cuando la victoria pasa mientras mirás
  const visto = useRef<Record<string, Resultado | undefined>>({})
  useEffect(() => {
    if (!actual) return
    const recien = actual.id in visto.current && !visto.current[actual.id] && actual.ganador
    if (recien && actual.ganador === rol) festejar('confeti')
    else if (recien && actual.ganador === otro(rol)) sonar('derrota')
    visto.current[actual.id] = actual.ganador
  }, [actual, rol])

  // ---- en este celular ----
  // En "mismo" cada lado es una persona: "autor" es quien tiene el celular y "pareja" el otro
  const real = (lado: Rol): Rol => (lado === 'autor' ? rol : otro(rol))
  function ponerLocal(nueva: Local<E> | null) {
    if (distancia) return
    const antes = locales[modo]
    const j = nueva && { ...nueva, creada: nueva.creada ?? antes?.creada ?? Date.now() }
    setLocales((l) => ({ ...l, [modo]: j }))
    guardarLocal(def.juego, modo, j)
    // Al terminar en un mismo celular se anota quién ganó, para el podio
    if (modo === 'mismo' && !def.cooperativo && j?.ganador && j.ganador !== 'anulada' && !antes?.ganador) {
      const g = j.ganador === 'empate' ? 'empate' : real(j.ganador)
      datos.guardarResultado(def.juego, g, rol).catch(() => setAviso('No se pudo anotar el resultado en el podio.'))
    }
  }
  function nuevaLocal() {
    setAviso('')
    if (def.Preparar) setPreparando(true)
    else if (def.inicial) ponerLocal({ ...def.inicial('autor', modo), creada: Date.now() })
  }
  function jugarLocal(j: Jugada<E>) {
    ponerLocal(j)
    if (!def.cooperativo && j.ganador && j.ganador !== 'empate' && j.ganador !== 'anulada' && (!compu || j.ganador === 'autor')) festejar('confeti')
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
          const nueva = { ...j, creada: l.compu?.creada }
          guardarLocal(def.juego, 'compu', nueva)
          if (j.ganador === 'pareja') sonar('derrota')
          return { ...l, compu: nueva }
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
  async function poner(claveDato: string, valor: unknown, quien: Rol) {
    if (distancia) {
      if (enCurso) await partidas.hacer(() => datos.ponerEnPartida(enCurso.id, claveDato, valor, rol))
    } else if (local && !local.ganador) {
      const estado = local.estado as Record<string, Record<string, unknown> | undefined>
      ponerLocal({ ...local, estado: { ...estado, [claveDato]: { ...estado[claveDato], [quien]: valor } } as E })
    }
  }

  // ---- quién se llama cómo y qué se muestra ----
  const nombre = (r: Rol) =>
    distancia ? (r === rol ? 'Vos' : nombreSuyo)
    : compu ? (r === 'autor' ? 'Vos' : 'La compu')
    : r === 'autor' ? (mio?.nombre ?? 'Jugador 1') : (suyo?.nombre ?? 'Jugador 2')
  const partida: Jugada<E> | null = distancia ? (actual ? { estado: actual.estado as E, turno: actual.turno, ganador: actual.ganador } : null) : local
  const idPartida = distancia ? (actual?.id ?? '') : `local-${def.juego}-${modo}-${local?.creada ?? 0}`
  const yo: Rol = distancia ? rol : compu ? 'autor' : (partida?.turno ?? 'autor')
  const puedoJugar = !!partida && !partida.ganador && !ocupado && (distancia ? partida.turno === rol : compu ? partida.turno === 'autor' : true)

  // Juegos donde cada uno juega su parte: cuando está todo, cualquiera de los dos celulares anota el resultado
  const resultado = partida && !partida.ganador ? def.resolver?.(partida.estado) : undefined
  useEffect(() => {
    if (resultado && partida) terminar(resultado, partida.estado)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultado])

  let estadoTexto = ''
  if (partida?.ganador) {
    const g = partida.ganador
    estadoTexto = (g !== 'anulada' && def.final?.(partida.estado, g, yo, modo, nombre)) || (g === 'anulada' ? 'Partida anulada: no cuenta'
      : g === 'empate' ? 'Empate'
      : distancia ? (g === rol ? '¡Ganaste! 🏆' : `Ganó ${nombreSuyo}`)
      : compu ? (g === 'autor' ? '¡Le ganaste a la compu! 🏆' : 'Ganó la compu. ¿Otra?') : `¡Ganó ${nombre(g)}! 🏆`)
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
  const textoLocal = def.modos.includes('compu') && !def.modos.includes('mismo') ? 'contra la compu' : 'en este celular'
  const hayGanadas = mias.some((p) => p.ganador && p.ganador !== 'anulada')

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
            alListo={(j) => (distancia ? crear(j) : (setPreparando(false), ponerLocal({ ...j, creada: Date.now() })))} />
          {partida && (
            <button type="button" className="text-sm text-suave underline" onClick={() => setPreparando(false)}>Volver a la partida</button>
          )}
        </>
      ) : (
        <>
          {partida && (
            <div className="flex items-baseline justify-between gap-2">
              <p aria-live="polite" className="font-titulo text-xl">{estadoTexto}</p>
              {distancia && hayGanadas && !def.cooperativo && (
                <p className="shrink-0 text-xs text-suave">Vos {ganadas(rol)} · {nombreSuyo} {ganadas(otro(rol))}</p>
              )}
            </div>
          )}
          {partida && (
            <Tablero key={`${idPartida}-${rol}`} id={idPartida} estado={partida.estado} turno={partida.turno} ganador={partida.ganador} yo={yo} puedoJugar={puedoJugar}
              modo={modo} local={!distancia} nombre={nombre} jugar={distancia ? jugarDistancia : jugarLocal} terminar={terminar} listo={listo} poner={poner} />
          )}
          {distancia ? (
            enCurso ? (
              <div className="flex gap-2">
                {!def.cooperativo && <button className={`${botonSuave} flex-1`} onClick={rendirse}>Rendirme</button>}
                <button className={`${botonSuave} flex-1`} onClick={anular}>{def.cooperativo ? 'Dejar esta ronda' : 'Anular (no cuenta)'}</button>
              </div>
            ) : (
              <button className={boton} onClick={() => (Preparar ? setPreparando(true) : def.inicial && crear(def.inicial(rol, 'distancia')))} disabled={partidas.cargando}>
                {def.cooperativo ? (actual ? 'Otra ronda' : `Jugar con ${nombreSuyo}`) : actual ? 'Revancha' : `Desafiar a ${nombreSuyo}`}
              </button>
            )
          ) : (
            <button className={partida && !partida.ganador ? botonSuave : boton} onClick={nuevaLocal}>
              {partida ? (partida.ganador ? 'Jugar otra' : 'Empezar de nuevo (esta no cuenta)') : 'Empezar'}
            </button>
          )}
        </>
      )}
    </Pantalla>
  )
}
