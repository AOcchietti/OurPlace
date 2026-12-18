import { IconBell, IconCalendar, IconDeviceGamepad2, IconGift, IconMail, IconMessageCircle } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Avatar } from '../components/Avatar'
import { Contador } from '../components/Contador'
import { Fila } from '../components/Fila'
import { MenuLateral } from '../components/MenuLateral'
import { Novedades } from '../components/Novedades'
import { Pantalla } from '../components/Pantalla'
import { PreguntaHoy } from '../components/PreguntaHoy'
import { config } from '../config'
import { teToca } from '../juegos/pendiente'
import { resumen, useChatSinLeer } from '../lib/chat'
import { revisarPush } from '../lib/push'
import { ordenarEventos, useLista } from '../lib/datos'
import { aTexto, fechaLarga } from '../lib/fechas'
import { TODOS_LOS_JUEGOS } from '../lib/podio'
import { useSesion } from '../lib/sesion'
import { supabase } from '../lib/supabase'
import { usePerfiles } from '../lib/perfiles'

function saludo() {
  const h = new Date().getHours()
  if (h >= 6 && h < 13) return 'Buen día'
  if (h >= 13 && h < 21) return 'Buenas tardes'
  return 'Buenas noches'
}

// El inicio muestra solo lo que está pasando: mensajes sin leer, la pregunta sin responder, regalos por abrir,
// el próximo plan, cartas esperando y partidas abiertas. El resto está en el menú.
export function Inicio() {
  const { rol } = useSesion()
  const eventos = useLista('eventos')
  const regalos = useLista('regalos')
  const cartas = useLista('cartas')
  const perfiles = usePerfiles()
  const avisos = useLista('avisos')
  const partidas = useLista('partidas')
  const preguntas = useLista('preguntas')
  const [menu, setMenu] = useState(false)
  // Que la suscripción a las notificaciones de este celular esté bien hecha y anotada
  useEffect(() => void revisarPush(), [])
  const chat = useChatSinLeer()
  const sinLeer = avisos.lista.filter((a) => !a.leido && a.tipo !== 'mensaje').length // los del chat van aparte
  const mio = perfiles.lista.find((p) => p.rol === rol)
  const suyo = perfiles.lista.find((p) => p.rol !== rol)
  const nombreSuyo = suyo?.nombre ?? 'tu pareja'
  // Solo cuentan las que te escribieron a vos
  const cartasCerradas = cartas.lista.filter((c) => c.de !== rol && !c.abiertaEn).length
  const proximo = ordenarEventos(eventos.lista).find((e) => e.fecha >= aTexto(new Date()))
  // Los que te prepararon y todavía no abriste; si no hay, los tuyos que el otro todavía no abrió
  const paraAbrir = regalos.lista.filter((r) => r.de !== rol && !r.abierto).length
  const esperando = regalos.lista.filter((r) => r.de === rol && !r.abierto).length
  const cerrados = paraAbrir || esperando
  // Una partida abierta por juego (la más nueva)
  const abiertas = TODOS_LOS_JUEGOS.flatMap(({ juego, nombre }) => {
    const p = partidas.lista.find((q) => q.juego === juego)
    return p && !p.ganador ? [{ p, nombre }] : []
  })
  const error = eventos.error || regalos.error || cartas.error || perfiles.error
  const cargando = eventos.cargando || regalos.cargando || cartas.cargando || partidas.cargando

  const textoRegalos = paraAbrir
    ? paraAbrir === 1 ? 'Tenés 1 regalo para abrir' : `Tenés ${paraAbrir} regalos para abrir`
    : esperando === 1 ? `${nombreSuyo} todavía no abrió el que le preparaste` : `${nombreSuyo} tiene ${esperando} regalos tuyos sin abrir`
  const mostrarCartas = cartasCerradas > 0
  const nada = !cargando && !cerrados && !proximo && !mostrarCartas && !abiertas.length && !chat.cantidad && !preguntas.lista.some((p) => !p.respuestas[rol])

  return (
    <Pantalla
      antetitulo={mio ? `${saludo()}, ${mio.nombre}` : saludo()}
      titulo={config.nombreApp}
      extra={
        <div className="flex items-center gap-2">
          <Link to="/avisos" className="relative p-2 text-rosa" aria-label={sinLeer ? `Avisos, ${sinLeer} sin leer` : 'Avisos'}>
            <IconBell size={24} stroke={1.6} className={sinLeer ? 'latir' : ''} />
            {sinLeer > 0 && (
              <span className="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rosa px-1 text-[10px] text-white">
                {sinLeer > 9 ? '9+' : sinLeer}
              </span>
            )}
          </Link>
          <button type="button" onClick={() => setMenu(true)} className="relative flex -space-x-3 rounded-full"
            aria-label={chat.cantidad ? `Abrir el menú: perfil, chat (${chat.cantidad} sin leer) y ajustes` : 'Abrir el menú: perfil, chat y ajustes'}>
            {[mio, suyo].map((p) => p && <Avatar key={p.rol} nombre={p.nombre} foto={p.foto} tam={44} />)}
            {!mio && <Avatar nombre="?" tam={44} />}
            {chat.cantidad > 0 && <span className="absolute -top-0.5 -right-0.5 size-3.5 rounded-full border-2 border-fondo bg-rosa" aria-hidden />}
          </button>
        </div>
      }
    >
      <MenuLateral abierto={menu} cerrar={() => setMenu(false)} />
      {!supabase && <p className="text-xs text-suave">Modo de prueba: se guarda solo en este dispositivo.</p>}
      {error && <p role="alert" className="text-sm text-rosa">{error}</p>}
      <Contador />
      {!cargando && <Novedades rol={rol} nombreSuyo={suyo?.nombre ?? (rol === 'autor' ? 'ella' : 'él')} />}
      {chat.cantidad > 0 && chat.ultimo && (
        <Link to="/chat">
          <Fila icono={<IconMessageCircle size={20} />} color="bg-rosa-claro text-rosa" titulo={`${nombreSuyo} te escribió`}
            detalle={resumen(chat.ultimo).length > 70 ? `${resumen(chat.ultimo).slice(0, 70)}…` : resumen(chat.ultimo)}
            extra={<span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-rosa px-1.5 text-xs text-white">{chat.cantidad}</span>} />
        </Link>
      )}
      <PreguntaHoy nombreSuyo={nombreSuyo} />
      {cerrados > 0 && (
        <Link to="/regalos">
          <Fila icono={<IconGift size={20} />} color="bg-rosa-claro text-rosa" titulo="Regalos" detalle={textoRegalos} />
        </Link>
      )}
      {proximo && (
        <Link to={`/calendario/${proximo.id}`}>
          <Fila icono={<IconCalendar size={20} />} color="bg-salvia-claro text-salvia" titulo={proximo.titulo}
            detalle={`Próximo plan · ${fechaLarga(proximo.fecha)}${proximo.hora ? `, ${proximo.hora}` : ''}`} />
        </Link>
      )}
      {mostrarCartas && (
        <Link to="/cartas">
          <Fila icono={<IconMail size={20} />} color="bg-rosa-claro text-rosa" titulo="Cartas"
            detalle={cartasCerradas === 1 ? '1 carta esperando' : `${cartasCerradas} cartas esperando`} />
        </Link>
      )}
      {abiertas.map(({ p, nombre }) => {
        const toca = teToca(p, rol)
        return (
          <Link key={p.id} to={`/juegos/${p.juego}`}>
            <Fila icono={<IconDeviceGamepad2 size={20} />} color="bg-salvia-claro text-salvia" titulo={nombre}
              detalle={toca ? 'Partida abierta: te toca' : `Partida abierta: esperando a ${nombreSuyo}`}
              extra={toca ? <span className="rounded-full bg-rosa px-2.5 py-1 text-xs text-white">Te toca</span> : undefined} />
          </Link>
        )
      })}
      {nada && <p className="mt-2 text-center text-sm text-suave">Todo al día por acá. 💕</p>}
    </Pantalla>
  )
}
