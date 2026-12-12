import { IconBell, IconMessageCircle, IconX } from '@tabler/icons-react'
import { useEffect, useRef, useState } from 'react'
import { sonar } from '../lib/sonidos'
import { useLocation, useNavigate } from 'react-router-dom'
import { datos, useLista } from '../lib/datos'
import { ponerNumerito } from '../lib/push'
import type { Aviso } from '../lib/tipos'

// Cuando llega un aviso con la app abierta, aparece arriba unos segundos
export function AvisoEmergente() {
  const { lista, cargando } = useLista('avisos')
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const vistos = useRef<Set<string> | null>(null)
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const sinLeer = lista.filter((a) => !a.leido).length

  useEffect(() => ponerNumerito(sinLeer), [sinLeer])

  useEffect(() => {
    if (cargando) return
    if (!vistos.current) {
      vistos.current = new Set(lista.map((a) => a.id)) // los que ya estaban no se muestran
      return
    }
    const nuevo = lista.find((a) => !a.leido && !vistos.current!.has(a.id))
    lista.forEach((a) => vistos.current!.add(a.id))
    if (!nuevo) return
    const esChat = nuevo.tipo === 'mensaje'
    if (esChat ? pathname !== '/chat' : pathname !== '/avisos') {
      setAviso(nuevo)
      sonar(esChat ? 'mensaje' : 'notificacion')
    }
  }, [lista, cargando, pathname])

  useEffect(() => {
    if (!aviso) return
    const reloj = setTimeout(() => setAviso(null), 6000)
    return () => clearTimeout(reloj)
  }, [aviso])

  if (!aviso) return null
  return (
    <div role="status" className="aparecer-rapido fixed inset-x-3 top-[calc(env(safe-area-inset-top)+0.75rem)] z-40 mx-auto flex max-w-md items-start gap-3 rounded-2xl border border-borde bg-white p-3 shadow-lg">
      <button
        className="flex min-w-0 flex-1 items-start gap-3 text-left"
        onClick={() => {
          setAviso(null)
          void datos.marcarLeidos([aviso.id]).catch(() => {})
          navigate(aviso.ruta)
        }}
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-rosa-claro text-rosa">{aviso.tipo === 'mensaje' ? <IconMessageCircle size={18} aria-hidden /> : <IconBell size={18} aria-hidden />}</span>
        <span className="min-w-0">
          <span className="block font-medium break-words">{aviso.titulo}</span>
          <span className="block text-sm break-words text-suave">{aviso.cuerpo}</span>
        </span>
      </button>
      <button className="p-1 text-suave" onClick={() => setAviso(null)} aria-label="Cerrar aviso"><IconX size={16} /></button>
    </div>
  )
}
