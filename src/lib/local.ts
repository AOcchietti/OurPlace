// Modo de prueba: todo se guarda en este dispositivo. No protege nada.
import { unirFlota, type EstadoFlota } from '../juegos/flotaReglas'
import { aTexto } from './fechas'
import { PREGUNTAS } from './preguntas'
import type { Datos } from './datos'
import { borrarAudio, enlaceAudio, guardarAudio } from './audiosLocales'
import { borrarFoto, listarFotos, subirFoto } from './fotosLocales'
import type { Ajuste, Album, Aviso, Lectura, Mensaje, Carta, Evento, Ganada, Marca, Partida, Perfil, Plan, PreguntaDia, Regalo, Rol, Tabla, Valoracion } from './tipos'

function leer<T>(tabla: Tabla, inicial: T[] = []): T[] {
  try {
    const texto = localStorage.getItem(`rincon.${tabla}`)
    const datos = texto ? JSON.parse(texto) : inicial
    return Array.isArray(datos) ? datos : inicial
  } catch {
    return inicial
  }
}

// Para que todas las pantallas abiertas se enteren de los cambios
const oyentes = new Map<Tabla, Set<() => void>>()
export const avisarCambio = (tabla: Tabla) => {
  oyentes.get(tabla)?.forEach((f) => f())
  // El podio se arma con las partidas
  if (tabla === 'partidas') oyentes.get('podio')?.forEach((f) => f())
}

function guardar<T>(tabla: Tabla, lista: T[]) {
  try {
    localStorage.setItem(`rincon.${tabla}`, JSON.stringify(lista))
  } catch {
    throw new Error('No se pudo guardar en este dispositivo.')
  }
  queueMicrotask(() => avisarCambio(tabla))
}

const aDataUrl = (b: Blob) =>
  new Promise<string>((bien, mal) => {
    const lector = new FileReader()
    lector.onload = () => bien(lector.result as string)
    lector.onerror = () => mal(new Error('No se pudo leer la foto.'))
    lector.readAsDataURL(b)
  })

const id = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
const ejemplos: Plan[] = ['Cine en casa', 'Picnic', 'Cocinar juntos', 'Paseo'].map((texto, i) => ({ id: `ej${i}`, texto }))
const planes = () => leer<Plan>('planes', ejemplos)
// Pregunta del día de prueba: cada fecha tiene siempre la misma pregunta y la misma hora (entre las 10 y las 22)
function semilla(texto: string) {
  let h = 2166136261
  for (const c of texto) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return h >>> 0
}
type Respuesta = { fecha: string; rol: Rol; texto: string }
// En este celular el mensaje guarda a qué foto o audio apunta
type MensajeGuardado = Omit<Mensaje, 'foto' | 'audio' | 'fotoBorrada'> & { fotoId?: string; audioId?: string }
function preguntasDePrueba(): PreguntaDia[] {
  const respuestas = leer<Respuesta>('preguntas')
  const ahora = new Date()
  let desde = localStorage.getItem('rincon.preguntas-desde')
  if (!desde) {
    desde = aTexto(ahora)
    localStorage.setItem('rincon.preguntas-desde', desde)
  }
  const lista: PreguntaDia[] = []
  for (const d = new Date(ahora); aTexto(d) >= desde && lista.length < 60; d.setDate(d.getDate() - 1)) {
    const fecha = aTexto(d)
    const minuto = 10 * 60 + (semilla(`hora${fecha}`) % (12 * 60))
    if (fecha === aTexto(ahora) && ahora.getHours() * 60 + ahora.getMinutes() < minuto) continue
    const p = PREGUNTAS[semilla(fecha) % PREGUNTAS.length]
    const de = (r: Rol) => respuestas.find((x) => x.fecha === fecha && x.rol === r)?.texto
    lista.push({ fecha, tema: p.tema, texto: p.texto, respuestas: { autor: de('autor'), pareja: de('pareja') }, respondio: { autor: !!de('autor'), pareja: !!de('pareja') } })
  }
  return lista
}

const cambiarRegalo = (regaloId: string, cambio: Partial<Regalo>) =>
  guardar('regalos', leer<Regalo>('regalos').map((r) => (r.id === regaloId ? { ...r, ...cambio } : r)))

export const datosLocales: Datos = {
  eventos: async () => leer<Evento>('eventos'),
  crearEvento: async (e) => guardar('eventos', [...leer<Evento>('eventos'), { ...e, id: id() }]),
  borrarEvento: async (x) => guardar('eventos', leer<Evento>('eventos').filter((e) => e.id !== x)),

  planes: async () => planes(),
  crearPlan: async (texto) => guardar('planes', [...planes(), { id: id(), texto }]),
  editarPlan: async (x, texto) => guardar('planes', planes().map((p) => (p.id === x ? { ...p, texto } : p))),
  borrarPlan: async (x) => guardar('planes', planes().filter((p) => p.id !== x)),

  // Los de antes de la versión 2 no tienen "de": eran todos de él
  regalos: async () => leer<Regalo>('regalos').map((r) => ({ ...r, de: r.de ?? 'autor' })),
  crearRegalo: async (r, rol) =>
    guardar('regalos', [...leer<Regalo>('regalos'), { ...r, de: rol, id: id(), abierto: false, entregado: false }]),
  borrarRegalo: async (x) => guardar('regalos', leer<Regalo>('regalos').filter((r) => r.id !== x)),
  marcarEntregado: async (x, entregado) => cambiarRegalo(x, { entregado }),
  abrirRegalo: async (x, codigo, rol) => {
    const r = leer<Regalo>('regalos').find((g) => g.id === x)
    if (!r || (r.de ?? 'autor') === rol) return false // no se abre el que preparaste vos
    if (r.metodo === 'fecha' && aTexto(new Date()) < r.fecha!) return false
    if (r.metodo === 'codigo' && r.codigo?.trim().toLowerCase() !== codigo?.trim().toLowerCase()) return false
    cambiarRegalo(x, { abierto: true })
    return true
  },

  // El audio se guarda aparte; en la carta queda su número
  cartas: async () => Promise.all(leer<Carta>('cartas').map(async (c) => ({ ...c, de: c.de ?? 'autor', audio: c.audio ? await enlaceAudio(c.audio) : undefined }))),
  crearCarta: async (c, audio, rol) => {
    const clave = audio ? await guardarAudio(audio) : undefined
    guardar('cartas', [...leer<Carta>('cartas'), { ...c, de: rol, id: id(), audio: clave }])
  },
  borrarCarta: async (x) => {
    const carta = leer<Carta>('cartas').find((c) => c.id === x)
    if (carta?.audio) await borrarAudio(carta.audio)
    guardar('cartas', leer<Carta>('cartas').filter((c) => c.id !== x))
  },
  abrirCarta: async (x, rol) =>
    guardar('cartas', leer<Carta>('cartas').map((c) => (c.id === x && !c.abiertaEn && (c.de ?? 'autor') !== rol ? { ...c, abiertaEn: new Date().toISOString() } : c))),

  records: async () => leer<Marca>('records'),
  guardarRecord: async (juego, valor, rol) => guardar('records', [...leer<Marca>('records'), { juego, valor, rol }]),

  perfiles: async () => leer<Perfil>('perfiles'),
  guardarPerfil: async (p, foto) => {
    const lista = leer<Perfil>('perfiles')
    const antes = lista.find((x) => x.rol === p.rol)
    const nuevo = { ...p, foto: foto ? await aDataUrl(foto) : antes?.foto, desde: antes?.desde ?? new Date().toISOString() }
    guardar('perfiles', [...lista.filter((x) => x.rol !== p.rol), nuevo])
  },

  fotos: listarFotos,
  subirFoto,
  borrarFoto,

  valoraciones: async () => leer<Valoracion>('valoraciones'),
  guardarValoracion: async (v, rol) =>
    guardar('valoraciones', [...leer<Valoracion>('valoraciones').filter((x) => !(x.eventoId === v.eventoId && x.rol === rol)), { ...v, rol }]),

  partidas: async () => leer<Partida>('partidas').sort((a, b) => b.creada.localeCompare(a.creada)),
  crearPartida: async (p, rol) =>
    guardar('partidas', [...leer<Partida>('partidas'), { ...p, id: id(), creadaPor: rol, creada: new Date().toISOString() }]),
  jugar: async (x, cambios, rol) => {
    const lista = leer<Partida>('partidas')
    const p = lista.find((q) => q.id === x)
    if (!p || p.turno !== rol || p.ganador) return false
    guardar('partidas', lista.map((q) => (q.id === x ? { ...q, ...cambios } : q)))
    return true
  },
  terminarPartida: async (x, ganador, estado) =>
    guardar('partidas', leer<Partida>('partidas').map((q) => (q.id === x && !q.ganador ? { ...q, ganador, ...(estado === undefined ? {} : { estado }) } : q))),
  flotaLista: async (x, barcos, rol) =>
    guardar('partidas', leer<Partida>('partidas').map((q) => {
      if (q.id !== x || q.ganador) return q
      const j = unirFlota(q.estado as EstadoFlota, q.turno, rol, barcos)
      return { ...q, estado: j.estado, turno: j.turno }
    })),

  ponerEnPartida: async (x, clave, valor, rol) =>
    guardar('partidas', leer<Partida>('partidas').map((q) => {
      if (q.id !== x || q.ganador) return q
      const estado = (q.estado ?? {}) as Record<string, Record<string, unknown> | undefined>
      if (estado[clave]?.[rol] != null) return q
      return { ...q, estado: { ...estado, [clave]: { ...estado[clave], [rol]: valor } } }
    })),
  // En modo de prueba, lo jugado en un mismo celular se guarda junto con el podio
  guardarResultado: async (juego, ganador) =>
    guardar('podio', [...leer<Ganada>('podio'), { juego, ganador, fecha: new Date().toISOString(), juntos: true }]),
  podio: async () => {
    const distancia = leer<Partida>('partidas')
      .filter((p) => p.ganador && p.ganador !== 'anulada')
      .map((p): Ganada => ({ juego: p.juego, ganador: p.ganador as Ganada['ganador'], fecha: p.creada, juntos: false }))
    return [...distancia, ...leer<Ganada>('podio')].sort((a, b) => b.fecha.localeCompare(a.fecha))
  },

  albumes: async () => leer<Album>('albumes').filter((a) => a.id),
  crearAlbum: async (nombre) => {
    const nuevo: Album = { id: id(), nombre: nombre.trim(), fotos: [], creado: new Date().toISOString() }
    guardar('albumes', [...leer<Album>('albumes'), nuevo])
    return nuevo.id
  },
  renombrarAlbum: async (x, nombre) => guardar('albumes', leer<Album>('albumes').map((a) => (a.id === x ? { ...a, nombre: nombre.trim() } : a))),
  borrarAlbum: async (x) => guardar('albumes', leer<Album>('albumes').filter((a) => a.id !== x)),
  agregarAlAlbum: async (x, fotos) =>
    guardar('albumes', leer<Album>('albumes').map((a) => (a.id === x ? { ...a, fotos: [...fotos.filter((f) => !a.fotos.includes(f)), ...a.fotos] } : a))),
  quitarDelAlbum: async (x, foto) => guardar('albumes', leer<Album>('albumes').map((a) => (a.id === x ? { ...a, fotos: a.fotos.filter((f) => f !== foto) } : a))),

  configuracion: async () => leer<Ajuste>('configuracion'),
  guardarConfiguracion: async (clave, valor) =>
    guardar('configuracion', [...leer<Ajuste>('configuracion').filter((a) => a.clave !== clave), { clave, valor }]),
  cambiarClave: async () => {
    throw new Error('En el modo de prueba no hay contraseña.')
  },

  mensajes: async (antesDe) => {
    const todos = leer<MensajeGuardado>('mensajes').filter((m) => !antesDe || m.creado < antesDe).slice(-100)
    const fotos = todos.some((m) => m.fotoId) ? await listarFotos() : []
    return Promise.all(todos.map(async ({ fotoId, audioId, ...m }): Promise<Mensaje> => {
      const foto = fotoId ? fotos.find((f) => f.id === fotoId) : undefined
      return {
        ...m,
        foto: foto && { id: foto.id, url: foto.url, mini: foto.mini },
        fotoBorrada: !!fotoId && !foto,
        audio: audioId ? (await enlaceAudio(audioId)) ?? undefined : undefined,
      }
    }))
  },
  mandarMensaje: async ({ texto, foto, audio }, rol) => {
    const fotoId = foto ? await subirFoto(foto.grande, foto.mini) : undefined
    if (fotoId) {
      // Igual que en la de verdad: queda en la galería y en el álbum "Fotos del chat"
      const albumes = leer<Album>('albumes')
      const delChat = albumes.find((a) => a.nombre === 'Fotos del chat')
      guardar('albumes', delChat
        ? albumes.map((a) => (a === delChat ? { ...a, fotos: [fotoId, ...a.fotos] } : a))
        : [...albumes, { id: id(), nombre: 'Fotos del chat', fotos: [fotoId], creado: new Date().toISOString() }])
    }
    const audioId = audio ? await guardarAudio(audio) : undefined
    const nuevo: MensajeGuardado = { id: id(), de: rol, texto: texto.trim(), creado: new Date().toISOString(), fotoId, audioId }
    guardar('mensajes', [...leer<MensajeGuardado>('mensajes'), nuevo])
  },
  borrarMensaje: async (x) => {
    const m = leer<MensajeGuardado>('mensajes').find((y) => y.id === x)
    if (m?.audioId) await borrarAudio(m.audioId)
    guardar('mensajes', leer<MensajeGuardado>('mensajes').filter((y) => y.id !== x))
  },
  lecturas: async () => leer<Lectura>('lecturas'),
  mirarChat: async (activo, rol) => {
    const ahora = new Date()
    const nueva: Lectura = { rol, leidoHasta: ahora.toISOString(), mirandoHasta: activo ? new Date(+ahora + 40_000).toISOString() : undefined }
    guardar('lecturas', [...leer<Lectura>('lecturas').filter((l) => l.rol !== rol), nueva])
  },

  preguntas: async () => preguntasDePrueba(),
  responder: async (fecha, texto, rol) => {
    const lista = leer<Respuesta>('preguntas')
    if (lista.some((r) => r.fecha === fecha && r.rol === rol)) return
    guardar('preguntas', [...lista, { fecha, rol, texto: texto.trim() }])
  },

  // Los avisos y las notificaciones necesitan Supabase
  avisos: async () => [] as Aviso[],
  marcarLeidos: async () => {},
  borrarSuscripcion: async () => {},
  guardarSuscripcion: async () => {
    throw new Error('Las notificaciones funcionan cuando la app está conectada a Supabase.')
  },
  avisar: () => {},

  escuchar: (tabla, alCambiar) => {
    if (!oyentes.has(tabla)) oyentes.set(tabla, new Set())
    oyentes.get(tabla)!.add(alCambiar)
    return () => void oyentes.get(tabla)!.delete(alCambiar)
  },
}
