import { IconChevronLeft, IconSend2, IconTrash } from '@tabler/icons-react'
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Avatar } from '../components/Avatar'
import { diaDelChat, hora, soloEmojis } from '../lib/chat'
import { datos, useLista } from '../lib/datos'
import { sonar } from '../lib/sonidos'
import { useSesion } from '../lib/sesion'
import type { Mensaje } from '../lib/tipos'

// Alto real de la pantalla: en el celular se achica cuando aparece el teclado
function usePantallaVisible() {
  const [vista, setVista] = useState<{ alto: number; arriba: number } | null>(null)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const ajustar = () => setVista({ alto: vv.height, arriba: vv.offsetTop })
    ajustar()
    vv.addEventListener('resize', ajustar)
    vv.addEventListener('scroll', ajustar)
    return () => {
      vv.removeEventListener('resize', ajustar)
      vv.removeEventListener('scroll', ajustar)
    }
  }, [])
  return vista
}

const conTeclado = () => matchMedia('(pointer: coarse)').matches

export function Chat() {
  const { rol } = useSesion()
  const recientes = useLista('mensajes')
  const lecturas = useLista('lecturas')
  const perfiles = useLista('perfiles')
  const suyo = perfiles.lista.find((p) => p.rol !== rol)
  const nombre = suyo?.nombre ?? 'tu pareja'
  const [viejos, setViejos] = useState<Mensaje[]>([])
  const [hayMas, setHayMas] = useState(true)
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [problema, setProblema] = useState('')
  const [elegido, setElegido] = useState<string | null>(null)
  const [ahora, setAhora] = useState(() => Date.now())
  const caja = useRef<HTMLDivElement>(null)
  const campo = useRef<HTMLTextAreaElement>(null)
  const pegadoAbajo = useRef(true)
  const altoAntes = useRef<number | null>(null)
  const ultimoVisto = useRef<string | null>(null)
  const vista = usePantallaVisible()

  const mensajes = useMemo(() => {
    const porId = new Map<string, Mensaje>()
    for (const m of [...viejos, ...recientes.lista]) porId.set(m.id, m)
    return [...porId.values()].sort((a, b) => Date.parse(a.creado) - Date.parse(b.creado))
  }, [viejos, recientes.lista])
  const ultimo = mensajes.at(-1)
  const suLectura = lecturas.lista.find((l) => l.rol !== rol)
  const estaMirando = !!suLectura?.mirandoHasta && Date.parse(suLectura.mirandoHasta) > ahora
  const ultimoMio = [...mensajes].reverse().find((m) => m.de === rol)
  const visto = !!ultimoMio && !!suLectura && Date.parse(suLectura.leidoHasta) >= Date.parse(ultimoMio.creado)

  // Mientras el chat está abierto y a la vista: "estoy mirando" (así no te llegan notificaciones de lo que ya ves)
  useEffect(() => {
    let reloj: number | undefined
    const mirar = (activo: boolean) => void datos.mirarChat(activo, rol).catch(() => {})
    const alCambiar = () => {
      clearInterval(reloj)
      if (document.visibilityState === 'visible') {
        mirar(true)
        reloj = window.setInterval(() => mirar(true), 20_000)
      } else mirar(false)
    }
    alCambiar()
    document.addEventListener('visibilitychange', alCambiar)
    return () => {
      clearInterval(reloj)
      document.removeEventListener('visibilitychange', alCambiar)
      mirar(false)
    }
  }, [rol])

  // Para el "En el chat" de arriba
  useEffect(() => {
    const reloj = setInterval(() => setAhora(Date.now()), 10_000)
    return () => clearInterval(reloj)
  }, [])

  // Llegó un mensaje suyo con el chat abierto: suena y queda leído
  useEffect(() => {
    if (!ultimo || recientes.cargando) return
    if (ultimoVisto.current && ultimoVisto.current !== ultimo.id && ultimo.de !== rol) {
      sonar('mensaje')
      if (document.visibilityState === 'visible') void datos.mirarChat(true, rol).catch(() => {})
    }
    ultimoVisto.current = ultimo.id
  }, [ultimo, recientes.cargando, rol])

  // Que la lista quede abajo de todo (salvo que estés leyendo más arriba)
  useLayoutEffect(() => {
    const c = caja.current
    if (!c) return
    if (altoAntes.current !== null) {
      c.scrollTop += c.scrollHeight - altoAntes.current // se cargaron los anteriores: no saltar
      altoAntes.current = null
    } else if (pegadoAbajo.current || ultimo?.de === rol) {
      c.scrollTop = c.scrollHeight
    }
  }, [mensajes.length, ultimo, rol, vista?.alto])

  async function cargarAnteriores() {
    const primero = mensajes[0]
    if (!primero) return
    try {
      const mas = await datos.mensajes(primero.creado)
      if (mas.length < 100) setHayMas(false)
      altoAntes.current = caja.current?.scrollHeight ?? null
      setViejos((v) => [...mas, ...v])
    } catch (e) {
      setProblema((e as Error).message)
    }
  }

  async function mandar(e?: React.FormEvent) {
    e?.preventDefault()
    const t = texto.trim()
    if (!t || enviando) return
    setEnviando(true)
    setProblema('')
    setTexto('')
    pegadoAbajo.current = true
    try {
      await datos.mandarMensaje(t, rol)
      sonar('enviar')
      await recientes.recargar()
      datos.avisar()
    } catch (err) {
      setTexto(t)
      setProblema((err as Error).message)
      sonar('error')
    }
    setEnviando(false)
  }

  async function borrar(m: Mensaje) {
    if (!confirm('¿Borrar este mensaje para los dos?')) return
    try {
      await datos.borrarMensaje(m.id)
      setViejos((v) => v.filter((x) => x.id !== m.id))
      setElegido(null)
      await recientes.recargar()
    } catch (err) {
      setProblema((err as Error).message)
    }
  }

  // El campo crece hasta 5 renglones
  useLayoutEffect(() => {
    const c = campo.current
    if (!c) return
    c.style.height = 'auto'
    c.style.height = `${Math.min(c.scrollHeight, 132)}px`
  }, [texto])

  const error = recientes.error || lecturas.error || problema
  return (
    <div
      className="fixed inset-x-0 top-0 z-10 mx-auto flex max-w-md flex-col"
      style={{ height: vista ? `${vista.alto}px` : '100dvh', transform: vista ? `translateY(${vista.arriba}px)` : undefined }}
    >
      <header className="flex items-center gap-3 border-b border-borde bg-fondo/90 px-2 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-2 backdrop-blur">
        <Link to="/" className="p-2 text-rosa" aria-label="Volver al inicio"><IconChevronLeft size={22} /></Link>
        <Link to="/perfil/pareja" className="flex min-w-0 items-center gap-3">
          <Avatar nombre={suyo?.nombre} foto={suyo?.foto} tam={40} />
          <span className="min-w-0">
            <span className="block truncate font-titulo text-lg leading-tight">{nombre}</span>
            <span className="block text-xs text-suave">
              {estaMirando ? <><span className="mr-1 inline-block size-2 rounded-full bg-salvia align-middle" />En el chat ahora</> : 'Chat solo de ustedes dos'}
            </span>
          </span>
        </Link>
      </header>

      <div
        ref={caja}
        data-sin-toque
        onScroll={(e) => {
          const c = e.currentTarget
          pegadoAbajo.current = c.scrollHeight - c.scrollTop - c.clientHeight < 80
        }}
        className="flex flex-1 flex-col gap-1 overflow-y-auto overscroll-contain px-3 py-3"
        role="log"
        aria-label={`Mensajes con ${nombre}`}
      >
        {hayMas && mensajes.length >= 100 && (
          <button type="button" onClick={cargarAnteriores} className="mb-2 self-center rounded-full bg-white/85 px-3 py-1 text-xs text-rosa">
            Ver mensajes anteriores
          </button>
        )}
        {!recientes.cargando && !mensajes.length && !recientes.error && (
          <p className="m-auto max-w-60 rounded-2xl bg-white/85 p-4 text-center text-sm text-suave">
            Acá pueden hablar ustedes dos solos. Escribile algo lindo a {nombre}. 💌
          </p>
        )}
        {mensajes.map((m, i) => {
          const mio = m.de === rol
          const antes = mensajes[i - 1]
          const nuevoDia = !antes || diaDelChat(antes.creado) !== diaDelChat(m.creado)
          const cambia = !antes || antes.de !== m.de || nuevoDia
          const grande = soloEmojis(m.texto)
          return (
            <Fragment key={m.id}>
              {nuevoDia && (
                <p className="my-2 self-center rounded-full bg-white/85 px-3 py-0.5 text-xs text-suave">{diaDelChat(m.creado)}</p>
              )}
              <div className={`flex flex-col ${mio ? 'items-end' : 'items-start'} ${cambia ? 'mt-1.5' : ''}`}>
                <button
                  type="button"
                  onClick={() => setElegido(elegido === m.id ? null : m.id)}
                  className={`max-w-[80%] text-left break-words whitespace-pre-wrap ${
                    grande ? 'px-1 text-4xl leading-tight'
                      : mio ? 'rounded-2xl rounded-br-md bg-rosa px-3 py-2 text-white shadow-sm'
                        : 'rounded-2xl rounded-bl-md border border-borde bg-white px-3 py-2 shadow-sm'
                  }`}
                >
                  {m.texto}
                  {!grande && (
                    <span className={`ml-2 inline-block translate-y-0.5 text-[10px] ${mio ? 'text-white/75' : 'text-suave'}`}>{hora(m.creado)}</span>
                  )}
                </button>
                {elegido === m.id && (
                  <span className="mt-1 flex items-center gap-2 text-xs text-suave">
                    {hora(m.creado)}
                    {mio && (
                      <button type="button" onClick={() => borrar(m)} className="flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-rosa">
                        <IconTrash size={13} aria-hidden /> Borrar
                      </button>
                    )}
                  </span>
                )}
                {m.id === ultimoMio?.id && m.id === ultimo?.id && (
                  <span className="mt-0.5 text-[11px] text-suave">{visto ? 'Visto' : 'Enviado'}</span>
                )}
              </div>
            </Fragment>
          )
        })}
      </div>

      {error && <p role="alert" className="bg-fondo px-4 py-1 text-sm text-rosa">{error}</p>}
      <form onSubmit={mandar} className="flex items-end gap-2 border-t border-borde bg-fondo px-3 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
        <label htmlFor="mensaje" className="sr-only">Mensaje</label>
        <textarea
          id="mensaje"
          ref={campo}
          rows={1}
          value={texto}
          maxLength={2000}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !conTeclado()) {
              e.preventDefault()
              void mandar()
            }
          }}
          placeholder="Escribí un mensaje…"
          className="max-h-33 min-h-11 flex-1 resize-none rounded-3xl border border-borde bg-white px-4 py-2.5 text-base"
        />
        <button
          type="submit"
          disabled={!texto.trim() || enviando}
          onPointerDown={(e) => e.preventDefault()} // así no se cierra el teclado al mandar
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-rosa text-white disabled:opacity-50"
          aria-label="Mandar"
        >
          <IconSend2 size={20} />
        </button>
      </form>
    </div>
  )
}
