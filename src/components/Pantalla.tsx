import type { ReactNode } from 'react'

export function Pantalla({ antetitulo, titulo, children }: { antetitulo: string; titulo: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-3 px-4 pt-[calc(env(safe-area-inset-top)+1.25rem)] pb-[calc(env(safe-area-inset-bottom)+6rem)]">
      <header>
        <p className="text-sm text-suave">{antetitulo}</p>
        <h1 className="font-titulo text-2xl">{titulo}</h1>
      </header>
      {children}
    </main>
  )
}

