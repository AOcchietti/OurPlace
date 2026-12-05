import { IconChevronLeft, IconChevronRight, IconPhotoPlus, IconTrash, IconX } from '@tabler/icons-react'
import { useState, type ChangeEvent } from 'react'
import { Pantalla } from '../components/Pantalla'
import { datos, useLista } from '../lib/datos'
import { boton } from '../lib/estilos'
import { reducir } from '../lib/imagen'

export function Galeria() {
  const { lista, cargando, error, hacer } = useLista('fotos')
  const [subiendo, setSubiendo] = useState('')
  const [abierta, setAbierta] = useState<string | null>(null)
  const indice = lista.findIndex((f) => f.id === abierta)
  const foto = lista[indice]

  async function elegir(e: ChangeEvent<HTMLInputElement>) {
    const input = e.target
    const archivos = Array.from(input.files ?? [])
    input.value = ''
    if (!archivos.length) return
    await hacer(async () => {
      for (const [i, archivo] of archivos.entries()) {
        setSubiendo(`Subiendo ${i + 1} de ${archivos.length}…`)
        await datos.subirFoto(await reducir(archivo, 1600, 0.8), await reducir(archivo, 480, 0.7))
      }
    })
    setSubiendo('')
  }

  async function borrar() {
    if (!confirm('¿Borrar esta foto? No se puede deshacer.')) return
    if (await hacer(() => datos.borrarFoto(foto.id))) setAbierta(null)
  }

  const mover = (n: number) => setAbierta(lista[(indice + n + lista.length) % lista.length].id)
  const redondo = 'rounded-full bg-white/15 p-3 text-white'

  return (
    <Pantalla antetitulo="Nuestros momentos" titulo="Galería">
      <label className={`${boton} flex cursor-pointer items-center justify-center gap-2 ${subiendo ? 'pointer-events-none opacity-60' : ''}`}>
        <IconPhotoPlus size={20} aria-hidden />
        {subiendo || 'Agregar fotos'}
        <input type="file" accept="image/*" multiple className="sr-only" onChange={elegir} disabled={!!subiendo} />
      </label>
      {error && <p role="alert" className="text-sm text-rosa">{error}</p>}
      {!cargando && !lista.length && <p className="text-center text-sm text-suave">Todavía no hay fotos.</p>}

      <div className="grid grid-cols-3 gap-1">
        {lista.map((f, i) => (
          <button key={f.id} onClick={() => setAbierta(f.id)} aria-label={`Ver foto ${i + 1}`} className="aspect-square overflow-hidden rounded-lg bg-rosa-claro">
            <img src={f.mini} alt="" loading="lazy" className="size-full object-cover" />
          </button>
        ))}
      </div>

      {foto && (
        <div role="dialog" aria-label="Foto" className="fixed inset-0 z-20 flex flex-col bg-black pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
          <div className="flex justify-between p-3">
            <button className={redondo} onClick={borrar} aria-label="Borrar foto"><IconTrash size={20} /></button>
            <button className={redondo} onClick={() => setAbierta(null)} aria-label="Cerrar"><IconX size={20} /></button>
          </div>
          <img src={foto.url} alt="" className="min-h-0 flex-1 object-contain" />
          <div className="flex justify-between p-3">
            <button className={redondo} onClick={() => mover(-1)} aria-label="Anterior"><IconChevronLeft size={20} /></button>
            <button className={redondo} onClick={() => mover(1)} aria-label="Siguiente"><IconChevronRight size={20} /></button>
          </div>
        </div>
      )}
    </Pantalla>
  )
}
