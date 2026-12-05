// Corazones, globos y confeti que aparecen por encima de todo.
// Cualquier pantalla puede llamar a festejar('corazones') y lo dibuja <Festejos />.
export type TipoFestejo = 'corazones' | 'globos' | 'confeti'

type Oyente = (tipo: TipoFestejo) => void
const oyentes = new Set<Oyente>()

export const festejar = (tipo: TipoFestejo) => oyentes.forEach((f) => f(tipo))

export function escucharFestejos(f: Oyente) {
  oyentes.add(f)
  return () => void oyentes.delete(f)
}

export const festejoAlAzar = (): TipoFestejo => (['corazones', 'globos', 'confeti'] as const)[Math.floor(Math.random() * 3)]

// Un festejo cada vez que se abre la app (no al cambiar de pantalla)
const CLAVE = 'rincon.festejado'
let festejado = false

export function marcarFestejado() {
  festejado = true
  try {
    sessionStorage.setItem(CLAVE, '1')
  } catch {
    // sin sessionStorage: alcanza con la variable
  }
}

export function festejarAlAbrir() {
  let yaEstaba = festejado
  try {
    yaEstaba ||= sessionStorage.getItem(CLAVE) === '1'
  } catch {
    // nada
  }
  if (yaEstaba) return
  marcarFestejado()
  setTimeout(() => festejar(festejoAlAzar()), 500)
}
