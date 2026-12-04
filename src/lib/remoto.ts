// Datos compartidos en Supabase. Quién puede ver qué lo deciden las reglas de supabase/esquema.sql
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Datos } from './datos'
import type { Regalo } from './tipos'

const FALLO = 'No se ha podido conectar. Revisa tu conexión y vuelve a intentarlo.'

async function pedir<T>(consulta: PromiseLike<{ data: T; error: unknown }>): Promise<T> {
  const { data, error } = await consulta
  if (error) {
    console.error(error)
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

export function datosRemotos(db: SupabaseClient): Datos {
  return {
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
