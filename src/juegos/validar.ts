// La app corrige sola el tutifruti: busca cada respuesta en Wikidata (la base de datos de Wikipedia)
// y se fija si la descripción encaja con la categoría. Ej.: "Peugeot" → "marca francesa de automóviles".
// No es perfecta: lo que no encuentra queda tachado como "no la encontré" y se puede destachar con un toque.

export type Veredicto = { estado: 'si' | 'no' | 'duda' | 'sin-conexion'; detalle?: string }

// Sin tildes y en minúscula, pero respetando la ñ (no es lo mismo que la n)
export const normal = (s: string) =>
  s.toLowerCase().normalize('NFC').replace(/ñ/g, '\u0001').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\u0001/g, 'ñ').trim().replace(/\s+/g, ' ')

export const empiezaBien = (palabra: string, letra: string) => {
  const n = normal(palabra)
  return n.length >= 2 && n[0] === normal(letra)
}

// Palabras que tiene que tener la descripción (sin tildes) para que cuente en cada categoría.
// Con * al final cuenta como comienzo de palabra ("gastronom*" → gastronomía, gastronómico); sin *, palabra entera.
// "cosa" acepta cualquier cosa que exista.
const PISTAS: Record<string, string[]> = {
  nombre: ['nombre*', 'given name', 'hipocoristico'],
  apellido: ['apellido*', 'family name', 'surname'],
  color: ['color*', 'colour', 'tonalidad', 'matiz', 'pigmento*'],
  alimento: [
    'alimento*', 'comida*', 'plato*', 'fruta*', 'fruto*', 'verdura*', 'hortaliza*', 'legumbre*', 'cereal*', 'bebida*', 'postre*', 'dulce*',
    'pan', 'queso*', 'carne*', 'pescado*', 'salsa*', 'condimento*', 'especia', 'especias', 'ingrediente*', 'lacteo*', 'golosina*', 'snack*',
    'bocadillo*', 'sopa*', 'guiso*', 'embutido*', 'pasta*', 'reposteria', 'pastel*', 'torta*', 'galleta*', 'helado*', 'comestible*',
    'gastronom*', 'culinari*', 'receta*', 'filete*', 'frito*', 'horno', 'edible', 'food', 'dish', 'fermentacion', 'leche', 'harina*',
    'masa', 'tuberculo*', 'semilla*', 'infusion*', 'cultivar*', 'aperitivo*', 'merienda*', 'desayuno*', 'chocolate*', 'caramelo*',
    'bizcocho*', 'empanad*', 'relleno*', 'hongo*', 'seta*', 'marisco*',
  ],
  animal: [
    'especie*', 'genero de', 'familia de', 'animal*', 'mamifero*', 'ave', 'aves', 'pez', 'peces', 'reptil*', 'insecto*', 'anfibio*',
    'raza*', 'subespecie*', 'orden de', 'aracnid*', 'molusco*', 'crustaceo*', 'felino*', 'canino*', 'taxon*', 'domestic*', 'cetaceo*',
    'roedor*', 'primate*', 'marsupial*', 'serpiente*', 'lagarto*', 'mariposa*', 'escarabajo*', 'gusano*', 'tortuga*', 'pajaro*', 'fauna',
  ],
  lugar: [
    'pais', 'paises', 'ciudad*', 'capital', 'municipio*', 'localidad*', 'pueblo*', 'provincia*', 'estado de', 'estado soberano', 'region*',
    'comuna*', 'departamento*', 'villa', 'poblacion', 'isla*', 'country', 'city', 'town', 'partido de', 'distrito*', 'condado*', 'canton*',
    'metropoli*', 'aldea*', 'continente*', 'territorio*', 'barrio*', 'nacion',
  ],
  cosa: [],
  cuerpo: [
    'organo*', 'hueso*', 'musculo*', 'articulacion*', 'parte del cuerpo', 'region del cuerpo', 'anatomi*', 'glandula*', 'extremidad*',
    'dedo*', 'miembro superior', 'miembro inferior', 'cuerpo humano', 'tejido*', 'body part', 'cabeza', 'cara', 'piel', 'diente*',
    'pelo', 'cuello', 'torso', 'abdomen', 'pierna*', 'brazo*', 'mano', 'manos', 'pie', 'pies', 'ojo', 'ojos', 'oreja*', 'nariz',
    'boca', 'labio*', 'lengua', 'sangre', 'cuerpo',
  ],
  profesion: ['profesion*', 'oficio*', 'ocupacion*', 'profesional*', 'trabajador*', 'persona que', 'persona encargada', 'especialista*', 'occupation', 'profession', 'empleo', 'cargo'],
  marca: [
    'marca*', 'empresa*', 'compania*', 'fabricante*', 'cadena', 'tienda*', 'supermercado*', 'firma', 'multinacional*', 'corporacion*',
    'grupo empresarial', 'brand', 'company', 'manufacturer', 'franquicia*', 'aerolinea*', 'banco', 'productora*', 'distribuidora*', 'conglomerado*',
  ],
  auto: ['automovil*', 'coche*', 'vehiculo*', 'autos', 'car manufacturer', 'automobile*', 'automotri*', 'camion*', 'motocicleta*'],
  cantante: [
    'cantante*', 'banda', 'grupo musical', 'grupo de', 'musico*', 'rapero*', 'rapera*', 'cantautor*', 'compositor*', 'dj', 'duo',
    'singer', 'band', 'musician', 'rapper', 'trap', 'regueton*', 'artista musical', 'orquesta*', 'conjunto musical', 'trovador*',
  ],
  actor: ['actor', 'actores', 'actriz', 'actrices', 'actress'],
  pelicula: [
    'pelicula*', 'serie', 'series', 'film*', 'telenovela*', 'miniserie*', 'largometraje*', 'saga*', 'tetralogia*', 'trilogia*', 'animad*',
    'sitcom*', 'programa de television', 'anime', 'television series', 'documental*', 'cortometraje*',
  ],
  cancion: ['cancion*', 'sencillo*', 'single', 'tema musical', 'song', 'himno*', 'composicion*'],
}
// Cada pista como expresión: siempre empieza al comienzo de una palabra
const comoRegla = (p: string) => {
  const prefijo = p.endsWith('*')
  const texto = (prefijo ? p.slice(0, -1) : p).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(^|[^a-zñ0-9])${texto}${prefijo ? '' : '($|[^a-zñ0-9])'}`)
}
const REGLAS: Record<string, RegExp[]> = Object.fromEntries(Object.entries(PISTAS).map(([c, ps]) => [c, ps.map(comoRegla)]))

type Resultado = { label?: string; description?: string; match?: { text?: string } }
const cache = new Map<string, Promise<Resultado[] | null>>()
let cola: Promise<unknown> = Promise.resolve()
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms))

// De a una búsqueda por vez y sin apurar, para no molestar a Wikidata
function buscar(palabra: string): Promise<Resultado[] | null> {
  const clave = normal(palabra)
  const ya = cache.get(clave)
  if (ya) return ya
  const pedido = cola.then(async () => {
    try {
      const url = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(palabra.trim())}&language=es&uselang=es&type=item&limit=12&format=json&origin=*`
      const r = await fetch(url)
      if (!r.ok) throw new Error(String(r.status))
      const j = (await r.json()) as { search?: Resultado[] }
      return j.search ?? []
    } catch {
      cache.delete(clave) // si falló la conexión, la próxima vez se vuelve a intentar
      return null
    } finally {
      await esperar(250)
    }
  })
  cola = pedido
  cache.set(clave, pedido)
  return pedido
}

export async function validar(palabra: string, letra: string, categoria: string): Promise<Veredicto> {
  if (!palabra.trim()) return { estado: 'no', detalle: 'Vacía' }
  if (!empiezaBien(palabra, letra)) return { estado: 'no', detalle: `No empieza con ${letra.toUpperCase()}` }
  const resultados = await buscar(palabra)
  if (!resultados) return { estado: 'sin-conexion' }
  const buscada = normal(palabra).replace(/^(el|la|los|las) /, '')
  const coinciden = resultados.filter((r) => {
    const textos = [r.label, r.match?.text].filter(Boolean).map((t) => normal(t!).replace(/^(el|la|los|las) /, ''))
    return textos.includes(buscada)
  })
  const reglas = REGLAS[categoria] ?? []
  if (!reglas.length) {
    // "Cosa": alcanza con que exista
    return coinciden.length ? { estado: 'si', detalle: coinciden[0].description } : { estado: 'duda' }
  }
  const buena = coinciden.find((r) => {
    const d = normal(r.description ?? '')
    return reglas.some((x) => x.test(d))
  })
  return buena ? { estado: 'si', detalle: buena.description } : { estado: 'duda' }
}
