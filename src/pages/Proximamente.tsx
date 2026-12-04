import { IconLock } from '@tabler/icons-react'
import { Pantalla } from '../components/Pantalla'
import { tarjeta } from '../lib/estilos'

export function Proximamente({ titulo }: { titulo: string }) {
  return (
    <Pantalla antetitulo="Una sorpresa más" titulo={titulo}>
      <div className={`${tarjeta} flex flex-col items-center gap-2 py-10 text-center`}>
        <span className="flex size-14 items-center justify-center rounded-full bg-rosa-claro text-rosa">
          <IconLock size={26} aria-hidden />
        </span>
        <p className="font-titulo text-lg">Todavía con candado</p>
        <p className="text-sm text-suave">Se abrirá más adelante.</p>
      </div>
    </Pantalla>
  )
}
