import { IconChevronRight, IconLogout, IconMail, IconMessageCircle, IconMessageCircleHeart, IconSettings, IconTrophy, IconUser, IconUserHeart, IconX } from '@tabler/icons-react'
import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { useChatSinLeer } from '../lib/chat'
import { useLista } from '../lib/datos'
import { useSesion } from '../lib/sesion'
import { Avatar } from './Avatar'

// Panel que sale desde la derecha al tocar las fotos de perfil del inicio
export function MenuLateral({ abierto, cerrar }: { abierto: boolean; cerrar: () => void }) {
  const { rol, salir } = useSesion()
  const perfiles = useLista('perfiles')
  const mio = perfiles.lista.find((p) => p.rol === rol)
  const suyo = perfiles.lista.find((p) => p.rol !== rol)
  const chat = useChatSinLeer()

  useEffect(() => {
    if (!abierto) return
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && cerrar()
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [abierto, cerrar])

  const item = (a: string, icono: ReactNode, texto: string, numerito = 0) => (
    <Link to={a} onClick={cerrar} className="flex items-center gap-3 rounded-xl px-3 py-3 active:bg-rosa-claro/60">
      <span className="text-rosa">{icono}</span>
      <span className="flex-1">{texto}</span>
      {numerito > 0 && (
        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rosa px-1.5 text-xs text-white" aria-label={`${numerito} sin leer`}>
          {numerito > 9 ? '9+' : numerito}
        </span>
      )}
      <IconChevronRight size={16} className="text-suave" aria-hidden />
    </Link>
  )

  return createPortal(
    <div className={`fixed inset-0 z-40 ${abierto ? '' : 'pointer-events-none'}`} aria-hidden={!abierto}>
      <div onClick={cerrar} className={`absolute inset-0 bg-tinta/40 transition-opacity duration-300 ${abierto ? 'opacity-100' : 'opacity-0'}`} />
      <nav aria-label="Menú" role="dialog" aria-modal="true"
        className={`absolute inset-y-0 right-0 flex w-[82%] max-w-xs flex-col gap-1 overflow-y-auto bg-fondo px-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-[calc(env(safe-area-inset-bottom)+1rem)] shadow-xl transition-transform duration-300 ease-out ${abierto ? 'translate-x-0' : 'translate-x-full'}`}>
        <button type="button" onClick={cerrar} className="self-end p-2 text-suave" aria-label="Cerrar el menú"><IconX size={20} /></button>
        <Link to="/perfil/yo" onClick={cerrar} className="mb-2 flex items-center gap-3 rounded-2xl bg-white p-3">
          <Avatar nombre={mio?.nombre} foto={mio?.foto} tam={56} />
          <span className="min-w-0">
            <span className="block truncate font-titulo text-xl">{mio?.nombre ?? 'Vos'}</span>
            {mio?.titulo && <span className="block truncate text-sm text-rosa">{mio.titulo}</span>}
          </span>
        </Link>
        {item('/perfil/yo', <IconUser size={20} />, 'Ver y editar mi perfil')}
        {suyo && item('/perfil/pareja', <IconUserHeart size={20} />, `El perfil de ${suyo.nombre}`)}
        <hr className="my-1 border-borde" />
        {item('/chat', <IconMessageCircle size={20} />, suyo ? `Chat con ${suyo.nombre}` : 'Chat', chat.cantidad)}
        {item('/cartas', <IconMail size={20} />, 'Cartas')}
        {item('/preguntas', <IconMessageCircleHeart size={20} />, 'Preguntas del día')}
        {item('/juegos/podio', <IconTrophy size={20} />, 'El podio')}
        <hr className="my-1 border-borde" />
        {item('/ajustes', <IconSettings size={20} />, 'Ajustes')}
        {salir && (
          <button type="button" onClick={() => confirm('¿Cerrar sesión en este celular?') && salir()} className="mt-auto flex items-center gap-3 rounded-xl px-3 py-3 text-suave">
            <IconLogout size={20} /> Cerrar sesión
          </button>
        )}
      </nav>
    </div>,
    document.body,
  )
}
