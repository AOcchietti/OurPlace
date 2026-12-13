import { IconBell, IconBellOff, IconBellRinging, IconCircleCheck, IconCircleX, IconCalendar, IconChecks, IconDeviceGamepad2, IconGift, IconHeart, IconMail, IconMessageCircleHeart, IconPhoto, IconStar } from '@tabler/icons-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Pantalla } from '../components/Pantalla'
import { datos, useLista } from '../lib/datos'
import { boton, botonSuave, tarjeta } from '../lib/estilos'
import { festejar } from '../lib/festejo'
import { activarPush, estadoPush, explicarPrueba, probarPush, type EstadoPush, type ResultadoPrueba } from '../lib/push'
import { supabase } from '../lib/supabase'
import { haceCuanto } from '../lib/tiempo'
import type { Aviso } from '../lib/tipos'

const iconos: Record<string, ReactNode> = {
  regalo: <IconGift size={18} />,
  evento: <IconCalendar size={18} />,
  valoracion: <IconStar size={18} />,
  carta: <IconMail size={18} />,
  foto: <IconPhoto size={18} />,
  juego: <IconDeviceGamepad2 size={18} />,
  record: <IconDeviceGamepad2 size={18} />,
  pregunta: <IconMessageCircleHeart size={18} />,
}

export function Avisos() {
  const avisos = useLista('avisos')
  const { cargando, error, hacer } = avisos
  const lista = avisos.lista.filter((a) => a.tipo !== 'mensaje') // los del chat tienen su propio numerito
  const navigate = useNavigate()
  const sinLeer = lista.filter((a) => !a.leido)

  async function abrir(a: Aviso) {
    if (!a.leido) await hacer(() => datos.marcarLeidos([a.id]))
    navigate(a.ruta)
  }

  return (
    <Pantalla volver={{ a: '/', texto: 'Inicio' }} antetitulo="Tu buzón" titulo="Avisos">
      <ActivarNotificaciones />
      {error && <p role="alert" className="text-sm text-rosa">{error}</p>}
      {!supabase && <p className="text-sm text-suave">En modo de prueba no llegan avisos: necesitan Supabase.</p>}
      {sinLeer.length > 0 && (
        <button className={`${botonSuave} flex items-center gap-1.5 self-end`} onClick={() => hacer(() => datos.marcarLeidos(sinLeer.map((a) => a.id)))}>
          <IconChecks size={16} aria-hidden /> Marcar todo como leído
        </button>
      )}
      {!cargando && supabase && !lista.length && (
        <div className={`${tarjeta} flex flex-col items-center gap-2 py-8 text-center`}>
          <IconHeart size={28} className="latir text-rosa" aria-hidden />
          <p className="text-sm text-suave">Todavía no te llegó nada. Ya va a llegar.</p>
        </div>
      )}
      <ul className="flex flex-col gap-2">
        {lista.map((a) => (
          <li key={a.id}>
            <button onClick={() => abrir(a)} className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left ${a.leido ? 'border-borde bg-white' : 'border-rosa/40 bg-rosa-claro/50'}`}>
              <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${a.leido ? 'bg-fondo text-suave' : 'bg-white text-rosa'}`}>
                {iconos[a.tipo] ?? <IconHeart size={18} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className={`break-words ${a.leido ? '' : 'font-medium'}`}>{a.titulo}</span>
                  <span className="shrink-0 text-xs text-suave">{haceCuanto(a.creado)}</span>
                </span>
                <span className="block text-sm break-words text-suave">{a.cuerpo}</span>
              </span>
              {!a.leido && <span className="mt-2 size-2 shrink-0 rounded-full bg-rosa" aria-label="Sin leer" />}
            </button>
          </li>
        ))}
      </ul>
    </Pantalla>
  )
}

// En Ajustes (conPrueba): si ya están activadas, deja mandarse una de prueba y volver a activarlas
export function ActivarNotificaciones({ conPrueba = false }: { conPrueba?: boolean }) {
  const [estado, setEstado] = useState<EstadoPush | null>(null)
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    estadoPush().then(setEstado, () => setEstado('no-soportado'))
  }, [])

  async function activar(rehacer = false) {
    setError('')
    setOcupado(true)
    try {
      await activarPush(rehacer)
      setEstado('activo')
      festejar('corazones')
    } catch (e) {
      setError((e as Error).message)
      setEstado(await estadoPush().catch(() => 'no-soportado' as const))
    } finally {
      setOcupado(false)
    }
  }

  if (!supabase || !estado) return null
  if (estado === 'activo') return conPrueba ? <PruebaNotificaciones rehacer={() => activar(true)} ocupado={ocupado} error={error} /> : null
  const textos: Record<Exclude<EstadoPush, 'activo'>, string> = {
    instalar: 'Para que te lleguen al celular, primero agregá la app a la pantalla de inicio (Compartir → Agregar a inicio) y abrila desde ahí.',
    'no-soportado': 'Este navegador no permite notificaciones.',
    bloqueado: 'Las notificaciones están bloqueadas. Se pueden permitir desde los ajustes del celular.',
    inactivo: 'Te avisamos cuando haya un regalo, un plan nuevo, una carta o te toque jugar.',
  }
  return (
    <section className={`${tarjeta} flex flex-col gap-3`}>
      <p className="flex items-start gap-2 text-sm text-suave">
        {estado === 'inactivo' ? <IconBell size={18} className="shrink-0 text-rosa" aria-hidden /> : <IconBellOff size={18} className="shrink-0" aria-hidden />}
        {textos[estado]}
      </p>
      {error && <p role="alert" className="text-sm text-rosa">{error}</p>}
      {estado === 'inactivo' && (
        <button className={`${boton} flex items-center justify-center gap-2`} onClick={() => activar()} disabled={ocupado}>
          <IconBell size={18} aria-hidden /> {ocupado ? 'Activando…' : 'Activar notificaciones'}
        </button>
      )}
    </section>
  )
}

function PruebaNotificaciones({ rehacer, ocupado, error }: { rehacer: () => void; ocupado: boolean; error: string }) {
  const [enviando, setEnviando] = useState(false)
  const [resultados, setResultados] = useState<ResultadoPrueba[] | null>(null)
  const [problema, setProblema] = useState('')

  async function probar() {
    setEnviando(true)
    setProblema('')
    setResultados(null)
    try {
      setResultados(await probarPush(8))
    } catch (e) {
      setProblema((e as Error).message)
    }
    setEnviando(false)
  }

  const explicados = resultados?.map(explicarPrueba) ?? []
  return (
    <section className={`${tarjeta} flex flex-col gap-3`}>
      <p className="flex items-start gap-2 text-sm">
        <IconBellRinging size={18} className="shrink-0 text-rosa" aria-hidden /> Las notificaciones están activadas en este celular.
      </p>
      <button className={`${boton} flex items-center justify-center gap-2`} onClick={probar} disabled={enviando}>
        <IconBell size={18} aria-hidden /> {enviando ? 'Mandando…' : 'Mandarme una de prueba'}
      </button>
      {enviando && (
        <p className="text-sm text-suave" aria-live="polite">
          Llega en unos 10 segundos. Salí de la app o bloqueá el celular para ver si aparece.
        </p>
      )}
      {problema && <p role="alert" className="text-sm text-rosa">{problema}</p>}
      {resultados && !resultados.length && (
        <p role="alert" className="text-sm text-rosa">No hay ningún celular tuyo anotado para recibirlas. Tocá "Volver a activar".</p>
      )}
      {explicados.length > 0 && (
        <ul className="flex flex-col gap-1.5 text-sm" aria-label="Resultado de la prueba">
          {explicados.map((e, i) => (
            <li key={i} className="flex items-start gap-2">
              {e.bien ? <IconCircleCheck size={18} className="shrink-0 text-salvia" aria-hidden /> : <IconCircleX size={18} className="shrink-0 text-rosa" aria-hidden />}
              {e.texto}
            </li>
          ))}
        </ul>
      )}
      {explicados.length > 0 && explicados.every((e) => e.bien) && (
        <p className="text-xs text-suave">
          Si dice que la recibió pero no te apareció: en iPhone, Ajustes → Notificaciones → Rincón (que estén permitidas y sin
          modo Concentración). En Android, que Chrome tenga permitidas las notificaciones de esta página.
        </p>
      )}
      <button className={`${botonSuave} self-start`} onClick={rehacer} disabled={ocupado}>
        {ocupado ? 'Activando…' : 'Volver a activar'}
      </button>
      {error && <p role="alert" className="text-sm text-rosa">{error}</p>}
    </section>
  )
}
