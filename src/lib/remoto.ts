// Datos compartidos en Supabase. Quién puede ver qué lo deciden las reglas de supabase/esquema.sql
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Datos } from './datos'
import type { Perfil, Regalo } from './tipos'

const FALTA = 'A la base de datos le falta un paso: ejecutá en Supabase el archivo nuevo de la carpeta supabase (lo explica el README).'
const FALLO = 'No se pudo conectar. Revisá tu conexión y probá de nuevo.'

async function pedir<T>(consulta: PromiseLike<{ data: T; error: unknown }>): Promise<T> {
  const { data, error } = await consulta
  if (error) {
    console.error(error)
    // Tabla o función que no existe: falta ejecutar algún archivo SQL
    if (['PGRST205', 'PGRST202', '42P01', '42883'].includes((error as { code?: string }).code ?? '')) throw new Error(FALTA)
    throw new Error(FALLO)
  }
  return data
}

type Secreto = { contenido: string; codigo: string | null }
type Fila = Omit<Regalo, 'abierto' | 'contenido' | 'codigo' | 'fecha'> & {
  fecha: string | null
  abierto_en: string | null
  regalo_secretos: Secreto | Secreto[] | null
}

const DURACION = 60 * 60 * 24 // segundos que vale cada enlace de foto
const JPEG = { contentType: 'image/jpeg', cacheControl: '31536000' }

export function datosRemotos(db: SupabaseClient): Datos {
  // Se reutilizan los enlaces para no volver a descargar las fotos cada vez
  const enlaces = new Map<string, { url: string; caduca: number }>()

  async function firmar(rutas: string[]) {
    const faltan = rutas.filter((r) => (enlaces.get(r)?.caduca ?? 0) < Date.now())
    if (!faltan.length) return
    const firmados = await pedir(db.storage.from('fotos').createSignedUrls(faltan, DURACION))
    for (const f of firmados ?? []) {
      if (f.path && f.signedUrl) enlaces.set(f.path, { url: f.signedUrl, caduca: Date.now() + (DURACION - 3600) * 1000 })
    }
  }

  return {
    perfiles: async () => {
      type FilaPerfil = Omit<Perfil, 'foto' | 'desde' | 'titulo' | 'siente' | 'busca'> & {
        titulo: string | null; siente: string | null; busca: string[] | null; foto: string | null; creado_en: string
      }
      const filas = ((await pedir(db.from('perfiles').select('rol, nombre, titulo, siente, busca, foto, creado_en'))) ?? []) as FilaPerfil[]
      await firmar(filas.flatMap((f) => (f.foto ? [f.foto] : [])))
      return filas.map((f) => ({
        rol: f.rol, nombre: f.nombre, titulo: f.titulo ?? undefined, siente: f.siente ?? undefined,
        busca: f.busca ?? [], foto: f.foto ? enlaces.get(f.foto)?.url : undefined, desde: f.creado_en,
      }))
    },
    guardarPerfil: async (p, foto) => {
      const carpeta = db.storage.from('fotos')
      const antes = (await pedir(db.from('perfiles').select('foto').eq('rol', p.rol).maybeSingle())) as { foto: string | null } | null
      const ruta = foto ? `perfil-${p.rol}-${Date.now()}.jpg` : undefined
      if (ruta) await pedir(carpeta.upload(ruta, foto!, JPEG))
      try {
        await pedir(db.from('perfiles').upsert({
          rol: p.rol, nombre: p.nombre, titulo: p.titulo ?? null, siente: p.siente ?? null, busca: p.busca,
          ...(ruta ? { foto: ruta } : {}),
        }))
      } catch (error) {
        if (ruta) await carpeta.remove([ruta])
        throw error
      }
      if (ruta && antes?.foto) await carpeta.remove([antes.foto]) // la foto vieja ya no se usa
    },

    cartas: async () => {
      const filas = ((await pedir(db.from('cartas').select('id, cuando, contenido, abierta_en').order('creado_en'))) ??
        []) as { id: string; cuando: string; contenido: string; abierta_en: string | null }[]
      return filas.map(({ abierta_en, ...c }) => ({ ...c, abiertaEn: abierta_en ?? undefined }))
    },
    crearCarta: async (c) => void (await pedir(db.from('cartas').insert(c))),
    borrarCarta: async (id) => void (await pedir(db.from('cartas').delete().eq('id', id))),
    abrirCarta: async (id) => void (await pedir(db.rpc('abrir_carta', { p_id: id }))),

    records: async () => (await pedir(db.from('records').select('juego, rol, valor').order('valor').limit(500))) ?? [],
    // El rol lo pone la base de datos, así nadie guarda récords en nombre del otro
    guardarRecord: async (juego, valor) => void (await pedir(db.from('records').insert({ juego, valor }))),

    fotos: async () => {
      const filas = ((await pedir(db.from('fotos').select('id, ruta, mini').order('creado_en', { ascending: false }))) ??
        []) as { id: string; ruta: string; mini: string }[]
      await firmar(filas.flatMap((f) => [f.ruta, f.mini]))
      return filas.map((f) => ({ id: f.id, url: enlaces.get(f.ruta)?.url ?? '', mini: enlaces.get(f.mini)?.url ?? '' }))
    },
    subirFoto: async (grande, mini) => {
      const nombre = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
      const ruta = `${nombre}.jpg`
      const rutaMini = `${nombre}-mini.jpg`
      const carpeta = db.storage.from('fotos')
      try {
        await pedir(carpeta.upload(ruta, grande, JPEG))
        await pedir(carpeta.upload(rutaMini, mini, JPEG))
        await pedir(db.from('fotos').insert({ ruta, mini: rutaMini }))
      } catch (error) {
        await carpeta.remove([ruta, rutaMini]) // no dejar archivos sueltos
        throw error
      }
    },
    borrarFoto: async (id) => {
      const fila = (await pedir(db.from('fotos').select('ruta, mini').eq('id', id).single())) as { ruta: string; mini: string }
      await pedir(db.storage.from('fotos').remove([fila.ruta, fila.mini]))
      await pedir(db.from('fotos').delete().eq('id', id))
    },

    eventos: async () => {
      const filas = await pedir(db.from('eventos').select('*'))
      return (filas ?? []).map((e) => ({ ...e, hora: e.hora ?? undefined }))
    },
    crearEvento: async (e) => void (await pedir(db.from('eventos').insert(e))),
    borrarEvento: async (id) => void (await pedir(db.from('eventos').delete().eq('id', id))),

    planes: async () => (await pedir(db.from('planes').select('id, texto').order('creado_en'))) ?? [],
    crearPlan: async (texto) => void (await pedir(db.from('planes').insert({ texto }))),
    editarPlan: async (id, texto) => void (await pedir(db.from('planes').update({ texto }).eq('id', id))),
    borrarPlan: async (id) => void (await pedir(db.from('planes').delete().eq('id', id))),

    regalos: async () => {
      const filas = (await pedir(
        db.from('regalos').select('*, regalo_secretos(contenido, codigo)').order('creado_en'),
      )) as unknown as Fila[]
      return filas.map(({ abierto_en, regalo_secretos, fecha, ...r }) => {
        const s = Array.isArray(regalo_secretos) ? regalo_secretos[0] : regalo_secretos
        return { ...r, fecha: fecha ?? undefined, abierto: !!abierto_en, contenido: s?.contenido, codigo: s?.codigo ?? undefined }
      })
    },
    crearRegalo: async ({ contenido, codigo, fecha, ...r }) => {
      const fila = await pedir(db.from('regalos').insert({ ...r, fecha: fecha ?? null }).select('id').single())
      const regaloId = (fila as { id: string }).id
      try {
        await pedir(db.from('regalo_secretos').insert({ regalo_id: regaloId, contenido, codigo: codigo ?? null }))
      } catch (error) {
        await db.from('regalos').delete().eq('id', regaloId)
        throw error
      }
    },
    borrarRegalo: async (id) => void (await pedir(db.from('regalos').delete().eq('id', id))),
    marcarEntregado: async (id, entregado) => void (await pedir(db.from('regalos').update({ entregado }).eq('id', id))),
    abrirRegalo: async (id, codigo) =>
      (await pedir(db.rpc('abrir_regalo', { p_id: id, p_codigo: codigo ?? null }))) === true,

    escuchar: (tabla, alCambiar) => {
      const canal = db
        .channel(`${tabla}-${Math.random().toString(36).slice(2)}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: tabla }, alCambiar)
        .subscribe()
      return () => void db.removeChannel(canal)
    },
  }
}
