import { useEffect, useState } from 'react'
import type { Perfil, Rol } from '../lib/tipos'
import { lider, type Cuenta } from '../lib/podio'
import { Avatar } from './Avatar'

const color: Record<Rol, string> = { autor: 'bg-rosa', pareja: 'bg-salvia' }

// Dos barras: la del que ganó más partidas queda más alta, con corona
export function Podio({ cuenta, perfiles, alto = 120 }: { cuenta: Cuenta; perfiles: Perfil[]; alto?: number }) {
  const gana = lider(cuenta)
  const max = Math.max(cuenta.autor, cuenta.pareja, 1)
  const roles: Rol[] = ['autor', 'pareja']
  // Las barras crecen al aparecer
  const [crecer, setCrecer] = useState(false)
  useEffect(() => {
    const t = requestAnimationFrame(() => setCrecer(true))
    return () => cancelAnimationFrame(t)
  }, [])
  const nombre = (r: Rol) => perfiles.find((p) => p.rol === r)?.nombre ?? (r === 'autor' ? 'Jugador 1' : 'Jugador 2')
  return (
    <div className="flex items-end justify-center gap-6" role="img"
      aria-label={`${nombre('autor')} ${cuenta.autor} partidas ganadas, ${nombre('pareja')} ${cuenta.pareja}`}>
      {roles.map((r) => {
        const perfil = perfiles.find((p) => p.rol === r)
        const h = Math.max(36, (cuenta[r] / max) * alto) // nunca tan bajita que no entre el número
        return (
          <div key={r} className="flex w-24 flex-col items-center gap-1">
            <span className={`h-6 text-xl ${gana === r ? 'pop' : 'invisible'}`} aria-hidden>👑</span>
            <Avatar nombre={perfil?.nombre} foto={perfil?.foto} tam={gana === r ? 48 : 40} />
            <span className="max-w-full truncate text-sm">{nombre(r)}</span>
            <div className={`flex w-full items-start justify-center rounded-t-xl pt-1.5 text-white transition-[height] duration-700 ease-out ${color[r]}`} style={{ height: crecer ? h : 8 }}>
              <span className="font-titulo text-2xl leading-none">{cuenta[r]}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}
