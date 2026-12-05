// Modo de prueba: todo se guarda en este dispositivo. No protege nada.
import { aTexto } from './fechas'
import type { Datos } from './datos'
import { borrarFoto, listarFotos, subirFoto } from './fotosLocales'
import type { Carta, Evento, Marca, Perfil, Plan, Regalo, Tabla } from './tipos'

function leer<T>(tabla: Tabla, inicial: T[] = []): T[] {
  try {
    const texto = localStorage.getItem(`rincon.${tabla}`)
    const datos = texto ? JSON.parse(texto) : inicial
    return Array.isArray(datos) ? datos : inicial
  } catch {
    return inicial
  }
}

function guardar<T>(tabla: Tabla, lista: T[]) {
  try {
    localStorage.setItem(`rincon.${tabla}`, JSON.stringify(lista))
  } catch {
    throw new Error('No se pudo guardar en este dispositivo.')
  }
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

  regalos: async () => leer<Regalo>('regalos'),
  crearRegalo: async (r) =>
    guardar('regalos', [...leer<Regalo>('regalos'), { ...r, id: id(), abierto: false, entregado: false }]),
  borrarRegalo: async (x) => guardar('regalos', leer<Regalo>('regalos').filter((r) => r.id !== x)),
  marcarEntregado: async (x, entregado) => cambiarRegalo(x, { entregado }),
  abrirRegalo: async (x, codigo) => {
    const r = leer<Regalo>('regalos').find((g) => g.id === x)
    if (!r) return false
    if (r.metodo === 'fecha' && aTexto(new Date()) < r.fecha!) return false
    if (r.metodo === 'codigo' && r.codigo?.trim().toLowerCase() !== codigo?.trim().toLowerCase()) return false
    cambiarRegalo(x, { abierto: true })
    return true
  },

  cartas: async () => leer<Carta>('cartas'),
  crearCarta: async (c) => guardar('cartas', [...leer<Carta>('cartas'), { ...c, id: id() }]),
  borrarCarta: async (x) => guardar('cartas', leer<Carta>('cartas').filter((c) => c.id !== x)),
  abrirCarta: async (x) =>
    guardar('cartas', leer<Carta>('cartas').map((c) => (c.id === x && !c.abiertaEn ? { ...c, abiertaEn: new Date().toISOString() } : c))),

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

  escuchar: () => () => {},
}
