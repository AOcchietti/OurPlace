import { IconCalendar, IconChevronLeft, IconChevronRight, IconTrash, IconX } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { reducir } from '../lib/imagen'
import { datos } from '../lib/datos'
import type { Foto } from '../lib/tipos'

// Grilla de miniaturas + visor a pantalla completa
export function Fotos({ lista, hacer, etiqueta }: {
  lista: Foto[]
  hacer: (accion: () => Promise<unknown>) => Promise<boolean>
  etiqueta?: (f: Foto) => { texto: string; ruta: string } | undefined
}) {
  const [abierta, setAbierta] = useState<string | null>(null)
  const indice = lista.findIndex((f) => f.id === abierta)
  const foto = lista[indice]
  const mover = (n: number) => setAbierta(lista[(indice + n + lista.length) % lista.length].id)
  const redondo = 'rounded-full bg-white/15 p-3 text-white'
  const info = foto && etiqueta?.(foto)

  useEffect(() => {
    if (!foto) return
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierta(null)
      if (e.key === 'ArrowRight') mover(1)
      if (e.key === 'ArrowLeft') mover(-1)
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  })

  async function borrar() {
    if (!confirm('¿Borrar esta foto? No se puede deshacer.')) return
    if (await hacer(() => datos.borrarFoto(foto.id))) setAbierta(null)
  }

  return (
    <>
      <div className="grid grid-cols-3 gap-1">
        {lista.map((f, i) => (
          <button key={f.id} onClick={() => setAbierta(f.id)} aria-label={`Ver foto ${i + 1}`} className="aspect-square overflow-hidden rounded-lg bg-rosa-claro">
            <img src={f.mini} alt="" loading="lazy" className="size-full object-cover" />
          </button>
        ))}
      </div>
      {foto &&
        createPortal(
          <div role="dialog" aria-label="Foto" className="fixed inset-0 z-40 flex flex-col bg-black pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
            <div className="flex justify-between p-3">
              <button className={redondo} onClick={borrar} aria-label="Borrar foto"><IconTrash size={20} /></button>
              <button className={redondo} onClick={() => setAbierta(null)} aria-label="Cerrar"><IconX size={20} /></button>
            </div>
            <img src={foto.url} alt="" className="min-h-0 flex-1 object-contain" />
            <div className="flex items-center justify-between gap-2 p-3">
              <button className={redondo} onClick={() => mover(-1)} aria-label="Anterior"><IconChevronLeft size={20} /></button>
              {info && (
                <Link to={info.ruta} className="flex min-w-0 items-center gap-1.5 rounded-full bg-white/15 px-4 py-2 text-sm text-white">
                  <IconCalendar size={16} aria-hidden />
                  <span className="truncate">{info.texto}</span>
                </Link>
              )}
              <button className={redondo} onClick={() => mover(1)} aria-label="Siguiente"><IconChevronRight size={20} /></button>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}

// Reduce y sube varias fotos, contando cuántas van
export async function subirFotos(archivos: File[], avance: (texto: string) => void, eventoId?: string) {
  for (const [i, archivo] of archivos.entries()) {
    avance(`Subiendo ${i + 1} de ${archivos.length}…`)
    await datos.subirFoto(await reducir(archivo, 1600, 0.8), await reducir(archivo, 480, 0.7), eventoId)
  }
}
