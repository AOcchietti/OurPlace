import { config } from '../config'
import type { Perfil } from '../lib/tipos'
import { Avatar } from './Avatar'

// El carnet del rincón (el mismo de la bienvenida)
export function Carnet({ perfil, foto }: { perfil: Pick<Perfil, 'nombre' | 'titulo' | 'siente' | 'busca' | 'desde' | 'rol'>; foto?: string }) {
  const desde = new Date(perfil.desde).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <div className="overflow-hidden rounded-2xl border border-borde bg-white">
      <div className="flex justify-between bg-rosa px-4 py-2 text-xs text-white">
        <span>{config.nombreApp}</span>
        <span>Carnet oficial</span>
      </div>
      <div className="flex items-center gap-4 p-4">
        <Avatar nombre={perfil.nombre} foto={foto} tam={72} />
        <div className="min-w-0">
          <p className="font-titulo text-2xl break-words">{perfil.nombre}</p>
          {perfil.titulo && <p className="text-sm text-rosa">{perfil.titulo}</p>}
        </div>
      </div>
      <dl className="grid gap-2 border-t border-borde p-4 text-sm">
        {perfil.siente && <Dato titulo="Siente por el desarrollador" valor={perfil.siente} />}
        {perfil.busca.length > 0 && <Dato titulo="Busca" valor={perfil.busca.join(', ')} />}
        <Dato titulo="Miembro desde" valor={desde} />
      </dl>
    </div>
  )
}

function Dato({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-suave">{titulo}</dt>
      <dd className="text-right">{valor}</dd>
    </div>
  )
}
