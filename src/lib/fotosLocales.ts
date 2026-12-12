// Fotos en modo de prueba: se guardan en este dispositivo (IndexedDB)
import { avisarCambio } from './local'
import type { Foto } from './tipos'

const cambio = () => queueMicrotask(() => avisarCambio('fotos'))

type Guardada = { id: string; grande: Blob; mini: Blob; creada: number; eventoId?: string }
const urls = new Map<string, Foto>()

async function usar<T>(modo: IDBTransactionMode, accion: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((bien, mal) => {
    const abrir = indexedDB.open('rincon', 1)
    abrir.onupgradeneeded = () => abrir.result.createObjectStore('fotos', { keyPath: 'id' })
    abrir.onsuccess = () => bien(abrir.result)
    abrir.onerror = () => mal(new Error('Este navegador no permite guardar fotos.'))
  })
  try {
    return await new Promise<T>((bien, mal) => {
      const t = db.transaction('fotos', modo)
      const peticion = accion(t.objectStore('fotos'))
      t.oncomplete = () => bien(peticion.result)
      t.onabort = t.onerror = () => mal(new Error('No se pudo guardar. Capaz que no queda espacio.'))
    })
  } finally {
    db.close()
  }
}

export async function listarFotos(): Promise<Foto[]> {
  const todas = await usar<Guardada[]>('readonly', (s) => s.getAll())
  return todas
    .sort((a, b) => b.creada - a.creada)
    .map((f) => {
      const foto = urls.get(f.id) ?? { id: f.id, url: URL.createObjectURL(f.grande), mini: URL.createObjectURL(f.mini), eventoId: f.eventoId }
      urls.set(f.id, foto)
      return foto
    })
}

export async function subirFoto(grande: Blob, mini: Blob, eventoId?: string) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  await usar('readwrite', (s) => s.put({ id, grande, mini, creada: Date.now(), eventoId }))
  cambio()
  return id
}

export async function borrarFoto(id: string) {
  await usar('readwrite', (s) => s.delete(id))
  cambio()
}
