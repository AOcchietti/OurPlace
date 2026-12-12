// Audios de las cartas en modo de prueba: se guardan en este dispositivo (IndexedDB)
const urls = new Map<string, string>()

async function usar<T>(modo: IDBTransactionMode, accion: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((bien, mal) => {
    const abrir = indexedDB.open('rincon-audios', 1)
    abrir.onupgradeneeded = () => abrir.result.createObjectStore('audios', { keyPath: 'id' })
    abrir.onsuccess = () => bien(abrir.result)
    abrir.onerror = () => mal(new Error('Este navegador no permite guardar audios.'))
  })
  try {
    return await new Promise<T>((bien, mal) => {
      const t = db.transaction('audios', modo)
      const peticion = accion(t.objectStore('audios'))
      t.oncomplete = () => bien(peticion.result)
      t.onabort = t.onerror = () => mal(new Error('No se pudo guardar el audio.'))
    })
  } finally {
    db.close()
  }
}

export async function guardarAudio(audio: Blob) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  await usar('readwrite', (s) => s.put({ id, audio }))
  return id
}

export async function enlaceAudio(id: string) {
  const ya = urls.get(id)
  if (ya) return ya
  const fila = await usar<{ audio: Blob } | undefined>('readonly', (s) => s.get(id))
  if (!fila) return undefined
  const url = URL.createObjectURL(fila.audio)
  urls.set(id, url)
  return url
}

export const borrarAudio = (id: string) => usar('readwrite', (s) => s.delete(id))
