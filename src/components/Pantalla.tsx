import { IconChevronLeft } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

export function Pantalla({ antetitulo, titulo, volver, extra, children }: {
  antetitulo: string
  titulo: string
  volver?: { a: string; texto: string }
  extra?: ReactNode
  children: ReactNode
}) {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-3 px-4 pt-[calc(env(safe-area-inset-top)+1.25rem)] pb-[calc(env(safe-area-inset-bottom)+6rem)]">
      {volver && (
        <Link to={volver.a} className="legible -mb-1 flex items-center gap-0.5 self-start text-sm text-rosa">
          <IconChevronLeft size={16} aria-hidden />
          {volver.texto}
        </Link>
      )}
      <header className="flex items-end justify-between gap-3">
        <div className="legible min-w-0">
          <p className="text-sm text-suave">{antetitulo}</p>
          <h1 className="font-titulo text-2xl">{titulo}</h1>
        </div>
        {extra}
      </header>
      {children}
    </main>
  )
}
