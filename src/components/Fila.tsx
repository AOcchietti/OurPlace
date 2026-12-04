import type { ReactNode } from 'react'
import { tarjeta } from '../lib/estilos'

export function Fila({ icono, color, titulo, detalle, extra }: {
  icono: ReactNode
  color: string
  titulo: string
  detalle: string
  extra?: ReactNode
}) {
  return (
    <div className={`${tarjeta} flex items-center gap-3`}>
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${color}`}>{icono}</span>
      <div className="min-w-0 flex-1">
        <p className="break-words">{titulo}</p>
        <p className="text-sm text-suave">{detalle}</p>
      </div>
      {extra}
    </div>
  )
}
