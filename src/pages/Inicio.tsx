import { IconBell, IconCalendar, IconGift, IconMail, IconPhotoPlus } from '@tabler/icons-react'
import { Link } from 'react-router-dom'
import { Avatar } from '../components/Avatar'
import { Contador } from '../components/Contador'
import { Fila } from '../components/Fila'
import { Pantalla } from '../components/Pantalla'
import { FondoFotos } from '../components/FondoFotos'
import { PreguntaHoy } from '../components/PreguntaHoy'
import { config } from '../config'
import { ordenarEventos, useLista } from '../lib/datos'
import { tarjeta } from '../lib/estilos'
import { aTexto, fechaLarga } from '../lib/fechas'
import { useSesion } from '../lib/sesion'
import { supabase } from '../lib/supabase'

function saludo() {
  const h = new Date().getHours()
  if (h >= 6 && h < 13) return 'Buen día'
  if (h >= 13 && h < 21) return 'Buenas tardes'
  return 'Buenas noches'
}

export function Inicio() {
  const { rol, salir } = useSesion()
  const eventos = useLista('eventos')
  const regalos = useLista('regalos')
  const cartas = useLista('cartas')
  const perfiles = useLista('perfiles')
  const avisos = useLista('avisos')
  const fotos = useLista('fotos')
  const sinLeer = avisos.lista.filter((a) => !a.leido).length
  const mio = perfiles.lista.find((p) => p.rol === rol)
  const suyo = perfiles.lista.find((p) => p.rol !== rol)
  const cartasCerradas = cartas.lista.filter((c) => !c.abiertaEn).length
  const proximo = ordenarEventos(eventos.lista).find((e) => e.fecha >= aTexto(new Date()))
  const cerrados = regalos.lista.filter((r) => !r.abierto).length
  const error = eventos.error || regalos.error || cartas.error || perfiles.error

  const textoRegalos =
    cerrados === 0 ? 'Descubrí los niveles'
    : rol === 'autor' ? `${cerrados} sin abrir`
    : cerrados === 1 ? 'Tenés 1 regalo para abrir' : `Tenés ${cerrados} regalos para abrir`

  const textoCartas =
    rol === 'autor'
      ? cartas.lista.length ? `${cartas.lista.length} escritas, ${cartasCerradas} sin abrir` : 'Escribí la primera'
      : cartasCerradas ? (cartasCerradas === 1 ? '1 carta esperando' : `${cartasCerradas} cartas esperando`)
      : cartas.lista.length ? 'Todas abiertas' : 'Todavía no hay cartas'

  return (
    // "isolate" para que el fondo de fotos quede detrás del contenido pero delante del color de la página
    <div className="relative isolate">
    <FondoFotos fotos={fotos.lista} />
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
          {mio && (
            <div className="flex -space-x-3">
              {[mio, suyo].map((p) => p && <Avatar key={p.rol} nombre={p.nombre} foto={p.foto} tam={44} />)}
            </div>
          )}
        </div>
      }
    >
      {!supabase && <p className="text-xs text-suave">Modo de prueba: se guarda solo en este dispositivo.</p>}
      {error && <p role="alert" className="text-sm text-rosa">{error}</p>}
      <Contador />
      <PreguntaHoy nombreSuyo={suyo?.nombre ?? 'tu pareja'} hayPareja={!!suyo} />
      <Link to="/regalos">
        <Fila icono={<IconGift size={20} />} color="bg-rosa-claro text-rosa" titulo="Regalos" detalle={textoRegalos} />
      </Link>
      <Link to="/calendario">
        <Fila
          icono={<IconCalendar size={20} />}
          color="bg-salvia-claro text-salvia"
          titulo={proximo?.titulo ?? 'Sin planes todavía'}
          detalle={proximo ? `${fechaLarga(proximo.fecha)}${proximo.hora ? `, ${proximo.hora}` : ''}` : 'Agregá el primero'}
        />
      </Link>
      <Link to="/cartas">
        <Fila icono={<IconMail size={20} />} color="bg-salvia-claro text-salvia" titulo="Abrime cuando…" detalle={cartas.cargando ? '' : textoCartas} />
      </Link>
      {!fotos.cargando && !fotos.lista.length && (
        <Link to="/galeria" className={`${tarjeta} flex flex-col items-center gap-2 py-8 text-suave`}>
          <IconPhotoPlus size={28} className="text-rosa" aria-hidden />
          Suban su primera foto: van a aparecer de fondo acá
        </Link>
      )}
      <div className="mt-4 flex flex-col items-center gap-3 text-sm text-suave">
        {rol === 'autor' && <Link to="/bienvenida" className="underline">Ver la bienvenida que le va a salir a ella</Link>}
        {salir && <button onClick={salir} className="underline">Cerrar sesión</button>}
      </div>
    </Pantalla>
    </div>
  )
}
