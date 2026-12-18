// Datos compartidos en Supabase. Quién puede ver qué lo deciden las reglas de supabase/esquema.sql
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Datos } from './datos'
import type { Ajuste, Album, Aviso, Ganada, Lectura, Mensaje, Partida, Perfil, PreguntaDia, Regalo, Rol, Tabla, Valoracion } from './tipos'

const FALTA = 'A la base de datos le falta un paso: ejecutá en Supabase el archivo nuevo de la carpeta supabase (lo explica el README).'
const FALLO = 'No se pudo conectar. Revisá tu conexión y probá de nuevo.'

async function pedir<T>(consulta: PromiseLike<{ data: T; error: unknown }>): Promise<T> {
  const { data, error } = await consulta
  if (error) {
    console.error(error)
    // Tabla o función que no existe, o permiso que todavía no se dio: falta ejecutar algún archivo SQL
    if (['PGRST205', 'PGRST202', '42P01', '42883', '42703', 'PGRST204', '42501'].includes((error as { code?: string }).code ?? '')) throw new Error(FALTA)
    throw new Error(FALLO)
  }
  return data
}

type Secreto = { contenido: string; codigo: string | null }
type Fila = Omit<Regalo, 'abierto' | 'contenido' | 'codigo' | 'fecha' | 'de'> & {
  de?: Rol // no está si todavía no se ejecutó v2-los-dos-crean.sql
  fecha: string | null
  abierto_en: string | null
  regalo_secretos: Secreto | Secreto[] | null
}

// Las listas que no son una tabla escuchan los cambios de otras
const tablasReales: Partial<Record<Tabla, string[]>> = { preguntas: ['preguntas_del_dia'], podio: ['partidas', 'resultados'], albumes: ['albumes', 'album_fotos'], lecturas: ['chat_lecturas'] }

const POR_TANDA = 100 // mensajes del chat que se traen de a una vez
// Los audios se suben con el tipo limpio ("audio/mp4", sin ";codecs=...") para que Supabase los acepte
const DURACION = 60 * 60 * 24 // segundos que vale cada enlace de foto
const JPEG = { contentType: 'image/jpeg', cacheControl: '31536000' }

export function datosRemotos(db: SupabaseClient): Datos {
  // Se reutilizan los enlaces para no volver a descargar las fotos cada vez
  const enlaces = new Map<string, { url: string; caduca: number }>()

  async function firmar(rutas: string[], carpeta = 'fotos') {
    const faltan = rutas.filter((r) => (enlaces.get(r)?.caduca ?? 0) < Date.now())
    if (!faltan.length) return
    const firmados = await pedir(db.storage.from(carpeta).createSignedUrls(faltan, DURACION))
    for (const f of firmados ?? []) {
      if (f.path && f.signedUrl) enlaces.set(f.path, { url: f.signedUrl, caduca: Date.now() + (DURACION - 3600) * 1000 })
    }
  }

  let relojAviso: number | undefined

  return {
    valoraciones: async () => {
      const filas = ((await pedir(db.from('valoraciones').select('evento_id, rol, estrellas, comentario'))) ?? []) as {
        evento_id: string; rol: Valoracion['rol']; estrellas: number; comentario: string
      }[]
      return filas.map(({ evento_id, ...v }) => ({ ...v, eventoId: evento_id }))
    },
    guardarValoracion: async (v, rol) =>
      void (await pedir(
        db.from('valoraciones').upsert({ evento_id: v.eventoId, rol, estrellas: v.estrellas, comentario: v.comentario, actualizado_en: new Date().toISOString() }),
      )),

    partidas: async () => {
      const filas = ((await pedir(db.from('partidas').select('*').order('creado_en', { ascending: false }).limit(30))) ?? []) as {
        id: string; juego: Partida['juego']; estado: unknown; turno: Partida['turno']; ganador: Partida['ganador'] | null
        creada_por: Partida['creadaPor']; creado_en: string
      }[]
      return filas.map((p) => ({
        id: p.id, juego: p.juego, estado: p.estado, turno: p.turno, ganador: p.ganador ?? undefined, creadaPor: p.creada_por, creada: p.creado_en,
      }))
    },
    crearPartida: async (p) => void (await pedir(db.from('partidas').insert(p))),
    jugar: async (id, { estado, turno, ganador }, rol) => {
      // Solo se guarda si todavía era tu turno: evita jugadas dobles
      const filas = (await pedir(
        db.from('partidas').update({ estado, turno, ganador: ganador ?? null }).eq('id', id).eq('turno', rol).is('ganador', null).select('id'),
      )) as unknown[]
      return filas.length > 0
    },
    terminarPartida: async (id, ganador, estado) =>
      void (await pedir(db.from('partidas').update(estado === undefined ? { ganador } : { ganador, estado }).eq('id', id).is('ganador', null))),
    flotaLista: async (id, barcos) => void (await pedir(db.rpc('flota_lista', { p_id: id, p_barcos: barcos }))),
    ponerEnPartida: async (id, clave, valor) => void (await pedir(db.rpc('partida_poner', { p_id: id, p_clave: clave, p_valor: valor }))),
    guardarResultado: async (juego, ganador) => void (await pedir(db.from('resultados').insert({ juego, ganador }))),
    albumes: async () => {
      const [albumes, fotos] = await Promise.all([
        pedir(db.from('albumes').select('id, nombre, creado_en').order('creado_en')),
        pedir(db.from('album_fotos').select('album_id, foto_id, agregada_en').order('agregada_en', { ascending: false }).limit(10000)),
      ])
      const de = ((fotos ?? []) as { album_id: string; foto_id: string }[])
      return ((albumes ?? []) as { id: string; nombre: string; creado_en: string }[]).map((a): Album => ({
        id: a.id, nombre: a.nombre, creado: a.creado_en, fotos: de.filter((f) => f.album_id === a.id).map((f) => f.foto_id),
      }))
    },
    crearAlbum: async (nombre) => ((await pedir(db.from('albumes').insert({ nombre: nombre.trim() }).select('id').single())) as { id: string }).id,
    renombrarAlbum: async (id, nombre) => void (await pedir(db.from('albumes').update({ nombre: nombre.trim() }).eq('id', id))),
    borrarAlbum: async (id) => void (await pedir(db.from('albumes').delete().eq('id', id))),
    agregarAlAlbum: async (id, fotos) => {
      if (fotos.length) await pedir(db.from('album_fotos').upsert(fotos.map((f) => ({ album_id: id, foto_id: f })), { ignoreDuplicates: true }))
    },
    quitarDelAlbum: async (id, foto) => void (await pedir(db.from('album_fotos').delete().eq('album_id', id).eq('foto_id', foto))),

    configuracion: async () => ((await pedir(db.from('configuracion').select('clave, valor'))) ?? []) as Ajuste[],
    guardarConfiguracion: async (clave, valor) => void (await pedir(db.from('configuracion').upsert({ clave, valor }))),
    cambiarClave: async (nueva) => {
      const { error } = await db.auth.updateUser({ password: nueva })
      if (error) throw new Error(/weak|short|least/i.test(error.message) ? 'La contraseña tiene que tener al menos 6 caracteres.' : /same/i.test(error.message) ? 'Es igual a la que ya tenías.' : 'No se pudo cambiar la contraseña.')
    },

    podio: async () => {
      type Fila = { juego: Ganada['juego']; ganador: Ganada['ganador']; creado_en: string }
      const [distancia, juntos] = await Promise.all([
        pedir(db.from('partidas').select('juego, ganador, creado_en').in('ganador', ['autor', 'pareja', 'empate']).order('creado_en', { ascending: false }).limit(5000)),
        pedir(db.from('resultados').select('juego, ganador, creado_en').order('creado_en', { ascending: false }).limit(5000)),
      ])
      const de = (filas: unknown, esJuntos: boolean) => ((filas ?? []) as Fila[]).map((f): Ganada => ({ juego: f.juego, ganador: f.ganador, fecha: f.creado_en, juntos: esJuntos }))
      return [...de(distancia, false), ...de(juntos, true)].sort((a, b) => b.fecha.localeCompare(a.fecha))
    },

    preguntas: async () => {
      // La base solo manda la respuesta del otro si ya respondiste la tuya
      const filas = ((await pedir(db.rpc('preguntas_hechas'))) ?? []) as {
        fecha: string; tema: string; texto: string; autor: string | null; pareja: string | null; respondio_autor: boolean; respondio_pareja: boolean
      }[]
      return filas.map((f): PreguntaDia => ({
        fecha: f.fecha, tema: f.tema, texto: f.texto,
        respuestas: { autor: f.autor ?? undefined, pareja: f.pareja ?? undefined },
        respondio: { autor: f.respondio_autor, pareja: f.respondio_pareja },
      }))
    },
    responder: async (fecha, texto) => void (await pedir(db.rpc('responder_pregunta', { p_fecha: fecha, p_texto: texto }))),

    mensajes: async (antesDe) => {
      let q = db.from('mensajes').select('id, de, texto, creado_en, audio, foto, imagen:fotos(id, ruta, mini)')
        .order('creado_en', { ascending: false }).limit(POR_TANDA)
      if (antesDe) q = q.lt('creado_en', antesDe)
      type Fila = {
        id: string; de: Rol; texto: string; creado_en: string; audio: string | null; foto: string | null
        imagen: { id: string; ruta: string; mini: string } | null
      }
      const filas = ((await pedir(q)) ?? []) as unknown as Fila[]
      await Promise.all([
        firmar(filas.flatMap((m) => (m.imagen ? [m.imagen.ruta, m.imagen.mini] : []))),
        firmar(filas.flatMap((m) => (m.audio ? [m.audio] : [])), 'audios'),
      ])
      return filas.reverse().map((m): Mensaje => ({
        id: m.id, de: m.de, texto: m.texto, creado: m.creado_en,
        foto: m.imagen ? { id: m.imagen.id, url: enlaces.get(m.imagen.ruta)?.url ?? '', mini: enlaces.get(m.imagen.mini)?.url ?? '' } : undefined,
        fotoBorrada: !m.imagen && !m.audio && !m.texto.trim(),
        audio: m.audio ? enlaces.get(m.audio)?.url : undefined,
      }))
    },
    mandarMensaje: async ({ texto, foto, audio }) => {
      const nombre = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
      if (foto) {
        // Igual que en la galería: foto grande y miniatura; la base la guarda en la galería y manda el mensaje
        const carpeta = db.storage.from('fotos')
        const [ruta, mini] = [`${nombre}.jpg`, `${nombre}-mini.jpg`]
        try {
          await pedir(carpeta.upload(ruta, foto.grande, JPEG))
          await pedir(carpeta.upload(mini, foto.mini, JPEG))
          await pedir(db.rpc('mandar_foto', { p_ruta: ruta, p_mini: mini, p_texto: texto.trim() }))
        } catch (error) {
          await carpeta.remove([ruta, mini])
          throw error
        }
        return
      }
      let ruta: string | null = null
      if (audio) {
        const tipo = audio.type.split(';')[0] || 'audio/mp4'
        ruta = `chat/${nombre}.${tipo.includes('webm') ? 'webm' : tipo.includes('ogg') ? 'ogg' : 'm4a'}`
        await pedir(db.storage.from('audios').upload(ruta, new Blob([audio], { type: tipo }), { contentType: tipo, cacheControl: '31536000' }))
      }
      try {
        await pedir(db.from('mensajes').insert({ texto: texto.trim(), ...(ruta ? { audio: ruta } : {}) }))
      } catch (error) {
        if (ruta) await db.storage.from('audios').remove([ruta])
        throw error
      }
    },
    borrarMensaje: async (x) => {
      const fila = (await pedir(db.from('mensajes').select('audio').eq('id', x).maybeSingle())) as { audio: string | null } | null
      await pedir(db.from('mensajes').delete().eq('id', x))
      if (fila?.audio) await db.storage.from('audios').remove([fila.audio]) // la foto queda en la galería
    },
    lecturas: async () => {
      const filas = ((await pedir(db.from('chat_lecturas').select('rol, leido_hasta, mirando_hasta'))) ?? []) as {
        rol: Rol; leido_hasta: string; mirando_hasta: string | null
      }[]
      return filas.map((l): Lectura => ({ rol: l.rol, leidoHasta: l.leido_hasta, mirandoHasta: l.mirando_hasta ?? undefined }))
    },
    mirarChat: async (activo) => void (await pedir(db.rpc('chat_mirando', { p_activo: activo }))),

    avisos: async () => {
      const filas = ((await pedir(db.from('avisos').select('id, tipo, titulo, cuerpo, ruta, leido_en, creado_en').order('creado_en', { ascending: false }).limit(60))) ?? []) as {
        id: string; tipo: string; titulo: string; cuerpo: string; ruta: string; leido_en: string | null; creado_en: string
      }[]
      return filas.map((a): Aviso => ({ id: a.id, tipo: a.tipo, titulo: a.titulo, cuerpo: a.cuerpo, ruta: a.ruta, leido: !!a.leido_en, creado: a.creado_en }))
    },
    marcarLeidos: async (ids) => {
      if (ids.length) await pedir(db.from('avisos').update({ leido_en: new Date().toISOString() }).in('id', ids))
    },
    borrarSuscripcion: async (endpoint) => void (await pedir(db.from('suscripciones').delete().eq('endpoint', endpoint))),
    guardarSuscripcion: async (s) => void (await pedir(db.from('suscripciones').upsert(s))),
    avisar: () => {
      // Se agrupan los cambios seguidos en un solo pedido
      clearTimeout(relojAviso)
      relojAviso = window.setTimeout(() => {
        db.functions.invoke('enviar-aviso', { body: {} }).catch(() => {})
      }, 1500)
    },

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
      // Con * para que funcione también antes de ejecutar v2-los-dos-crean.sql (sin la columna "de")
      const filas = ((await pedir(db.from('cartas').select('*').order('creado_en'))) ??
        []) as { id: string; de?: Rol; cuando: string; contenido: string; abierta_en: string | null; audio: string | null }[]
      await firmar(filas.flatMap((f) => (f.audio ? [f.audio] : [])), 'audios')
      return filas.map(({ id, de, cuando, contenido, abierta_en, audio }) => ({
        id, de: de ?? 'autor', cuando, contenido, abiertaEn: abierta_en ?? undefined, audio: audio ? enlaces.get(audio)?.url : undefined,
      }))
    },
    crearCarta: async (c, audio) => {
      let ruta: string | undefined
      if (audio) {
        const tipo = audio.type.split(';')[0] || 'audio/mp4'
        ruta = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${tipo.includes('webm') ? 'webm' : tipo.includes('ogg') ? 'ogg' : 'm4a'}`
        await pedir(db.storage.from('audios').upload(ruta, new Blob([audio], { type: tipo }), { contentType: tipo, cacheControl: '31536000' }))
      }
      try {
        await pedir(db.from('cartas').insert({ ...c, audio: ruta ?? null }))
      } catch (error) {
        if (ruta) await db.storage.from('audios').remove([ruta])
        throw error
      }
    },
    borrarCarta: async (id) => {
      const fila = (await pedir(db.from('cartas').select('audio').eq('id', id).maybeSingle())) as { audio: string | null } | null
      await pedir(db.from('cartas').delete().eq('id', id))
      if (fila?.audio) await db.storage.from('audios').remove([fila.audio])
    },
    abrirCarta: async (id) => void (await pedir(db.rpc('abrir_carta', { p_id: id }))),

    records: async () => (await pedir(db.from('records').select('juego, rol, valor').order('valor').limit(500))) ?? [],
    // El rol lo pone la base de datos, así nadie guarda récords en nombre del otro
    guardarRecord: async (juego, valor) => void (await pedir(db.from('records').insert({ juego, valor }))),

    fotos: async () => {
      const filas = ((await pedir(db.from('fotos').select('id, ruta, mini, evento_id').order('creado_en', { ascending: false }))) ??
        []) as { id: string; ruta: string; mini: string; evento_id: string | null }[]
      await firmar(filas.flatMap((f) => [f.ruta, f.mini]))
      return filas.map((f) => ({
        id: f.id, url: enlaces.get(f.ruta)?.url ?? '', mini: enlaces.get(f.mini)?.url ?? '', eventoId: f.evento_id ?? undefined,
      }))
    },
    subirFoto: async (grande, mini, eventoId) => {
      const nombre = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
      const ruta = `${nombre}.jpg`
      const rutaMini = `${nombre}-mini.jpg`
      const carpeta = db.storage.from('fotos')
      try {
        await pedir(carpeta.upload(ruta, grande, JPEG))
        await pedir(carpeta.upload(rutaMini, mini, JPEG))
        const fila = (await pedir(db.from('fotos').insert({ ruta, mini: rutaMini, evento_id: eventoId ?? null }).select('id').single())) as { id: string }
        return fila.id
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
      return filas.map(({ abierto_en, regalo_secretos, fecha, de, ...r }) => {
        const s = Array.isArray(regalo_secretos) ? regalo_secretos[0] : regalo_secretos
        return { ...r, de: de ?? 'autor', fecha: fecha ?? undefined, abierto: !!abierto_en, contenido: s?.contenido, codigo: s?.codigo ?? undefined }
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
      const canal = db.channel(`${tabla}-${Math.random().toString(36).slice(2)}`)
      for (const t of tablasReales[tabla] ?? [tabla]) canal.on('postgres_changes', { event: '*', schema: 'public', table: t }, alCambiar)
      canal.subscribe()
      return () => void db.removeChannel(canal)
    },
  }
}
