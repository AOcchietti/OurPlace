import { IconFolderPlus, IconPencil, IconPhotoPlus, IconTrash, IconX } from '@tabler/icons-react'
import { useState, type FormEvent } from 'react'
import { ElegirFoto } from '../components/ElegirFoto'
import { Fotos, subirFotos } from '../components/Fotos'
import { Pantalla } from '../components/Pantalla'
import { datos, useLista } from '../lib/datos'
import { boton, botonSuave, campo, tarjeta } from '../lib/estilos'
import { fechaLarga } from '../lib/fechas'
import { sonar } from '../lib/sonidos'

export function Galeria() {
  const { lista, cargando, error, hacer } = useLista('fotos')
  const eventos = useLista('eventos')
  const albumes = useLista('albumes')
  const [subiendo, setSubiendo] = useState('')
  const [albumId, setAlbumId] = useState<string | null>(null)
  const [eligiendo, setEligiendo] = useState(false)
  const [elegidas, setElegidas] = useState<Set<string>>(new Set())
  const [destino, setDestino] = useState(false) // panel "agregar a qué álbum"
  const [nuevo, setNuevo] = useState<string | null>(null) // nombre del álbum que se está creando
  const album = albumes.lista.find((a) => a.id === albumId)
  const visibles = album ? lista.filter((f) => album.fotos.includes(f.id)) : lista

  async function subir(archivos: File[]) {
    await hacer(async () => {
      const ids = await subirFotos(archivos, setSubiendo)
      if (album) await datos.agregarAlAlbum(album.id, ids)
    })
    setSubiendo('')
    albumes.recargar()
  }

  // Si la foto es de un plan, el visor lo muestra y lleva al plan
  const etiqueta = (f: { eventoId?: string }) => {
    const ev = eventos.lista.find((e) => e.id === f.eventoId)
    return ev && { texto: `${ev.titulo} · ${fechaLarga(ev.fecha)}`, ruta: `/calendario/${ev.id}` }
  }

  function elegir(id: string) {
    setElegidas((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  }
  function terminarEleccion() {
    setEligiendo(false)
    setElegidas(new Set())
    setDestino(false)
  }

  async function agregarA(id: string) {
    if (await albumes.hacer(() => datos.agregarAlAlbum(id, [...elegidas]))) {
      sonar('enviar')
      terminarEleccion()
      setAlbumId(id)
    }
  }
  async function crear(e: FormEvent) {
    e.preventDefault()
    if (!nuevo?.trim()) return
    let id = ''
    const bien = await albumes.hacer(async () => {
      id = await datos.crearAlbum(nuevo)
      if (elegidas.size) await datos.agregarAlAlbum(id, [...elegidas])
    })
    if (!bien) return
    sonar('enviar')
    setNuevo(null)
    terminarEleccion()
    setAlbumId(id)
  }
  async function renombrar() {
    if (!album) return
    const nombre = prompt('Nuevo nombre del álbum', album.nombre)
    if (nombre?.trim()) await albumes.hacer(() => datos.renombrarAlbum(album.id, nombre))
  }
  async function borrarAlbum() {
    if (!album || !confirm(`¿Borrar el álbum "${album.nombre}"? Las fotos no se borran: siguen en la galería.`)) return
    if (await albumes.hacer(() => datos.borrarAlbum(album.id))) setAlbumId(null)
  }

  const chip = (activo: boolean) => `shrink-0 rounded-full border px-3 py-1.5 text-sm transition-colors ${activo ? 'border-rosa bg-rosa text-white' : 'border-borde bg-white/85'}`

  return (
    <Pantalla antetitulo="Nuestros momentos" titulo={album ? album.nombre : 'Galería'}>
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1" role="tablist" aria-label="Álbumes">
        <button type="button" role="tab" aria-selected={!album} onClick={() => setAlbumId(null)} className={chip(!album)}>Todas ({lista.length})</button>
        {albumes.lista.map((a) => (
          <button key={a.id} type="button" role="tab" aria-selected={albumId === a.id} onClick={() => { setAlbumId(a.id); terminarEleccion() }} className={chip(albumId === a.id)}>
            {a.nombre} ({a.fotos.filter((f) => lista.some((x) => x.id === f)).length})
          </button>
        ))}
        <button type="button" onClick={() => setNuevo('')} className={`${chip(false)} flex items-center gap-1 text-rosa`}>
          <IconFolderPlus size={16} aria-hidden /> Álbum
        </button>
      </div>

      {nuevo !== null && (
        <form onSubmit={crear} className={`${tarjeta} flex flex-col gap-2`}>
          <label className="text-sm text-suave">
            Nombre del álbum nuevo
            <input autoFocus className={campo} value={nuevo} maxLength={60} onChange={(e) => setNuevo(e.target.value)} placeholder="Navidad 2026" />
          </label>
          {elegidas.size > 0 && <p className="text-xs text-suave">Se le agregan las {elegidas.size} fotos elegidas.</p>}
          <div className="flex gap-2">
            <button className={`${boton} flex-1`} disabled={!nuevo.trim()}>Crear álbum</button>
            <button type="button" className={botonSuave} onClick={() => setNuevo(null)}>Cancelar</button>
          </div>
        </form>
      )}

      {eligiendo ? (
        <div className={`${tarjeta} sticky top-2 z-10 flex flex-col gap-2`}>
          <div className="flex items-center justify-between">
            <span>{elegidas.size ? `${elegidas.size} elegidas` : 'Tocá las fotos que querés agregar'}</span>
            <button type="button" onClick={terminarEleccion} className="p-1 text-suave" aria-label="Cancelar"><IconX size={18} /></button>
          </div>
          {elegidas.size > 0 && !destino && (
            album ? <button type="button" className={boton} onClick={() => agregarA(album.id)}>Agregar a «{album.nombre}»</button>
            : <button type="button" className={boton} onClick={() => setDestino(true)}>Agregar a un álbum</button>
          )}
          {destino && (
            <div className="flex flex-wrap gap-1.5">
              {albumes.lista.map((a) => <button key={a.id} type="button" onClick={() => agregarA(a.id)} className={chip(false)}>{a.nombre}</button>)}
              <button type="button" onClick={() => setNuevo('')} className={`${chip(false)} text-rosa`}>+ Álbum nuevo</button>
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <ElegirFoto textoCamara="Sacar foto" textoGaleria={album ? 'Subir a este álbum' : 'Elegir fotos'} multiple ocupado={!!subiendo} alElegir={subir} />
          <div className="flex flex-wrap gap-2">
            {lista.length > 0 && (
              <button type="button" className={`${botonSuave} flex items-center gap-1`} onClick={() => setEligiendo(true)}>
                <IconPhotoPlus size={16} aria-hidden /> {album ? 'Agregar fotos de la galería' : 'Elegir para un álbum'}
              </button>
            )}
            {album && (
              <>
                <button type="button" className={`${botonSuave} flex items-center gap-1`} onClick={renombrar}><IconPencil size={16} aria-hidden /> Renombrar</button>
                <button type="button" className={`${botonSuave} flex items-center gap-1`} onClick={borrarAlbum}><IconTrash size={16} aria-hidden /> Borrar álbum</button>
              </>
            )}
          </div>
        </div>
      )}
      {subiendo && <p aria-live="polite" className="text-center text-sm text-suave">{subiendo}</p>}
      {(error || albumes.error) && <p role="alert" className="text-sm text-rosa">{error || albumes.error}</p>}
      {!cargando && !visibles.length && !eligiendo && (
        <p className="text-center text-sm text-suave">{album ? 'Este álbum todavía está vacío.' : 'Todavía no hay fotos.'}</p>
      )}
      <Fotos
        lista={eligiendo && album ? lista.filter((f) => !album.fotos.includes(f.id)) : visibles}
        hacer={hacer}
        etiqueta={etiqueta}
        elegidas={eligiendo ? elegidas : undefined}
        elegir={eligiendo ? elegir : undefined}
        quitar={album ? (f) => albumes.hacer(() => datos.quitarDelAlbum(album.id, f.id)) : undefined}
      />
    </Pantalla>
  )
}
