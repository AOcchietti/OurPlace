// Preguntas que ya viste con las dos respuestas (se guarda en este celular).
// Sirve para que el inicio muestre una sola vez "ya respondieron los dos" y después pase al historial.
const CLAVE = 'rincon.preguntas-vistas'

export function preguntasVistas(): Set<string> {
  try {
    const lista = JSON.parse(localStorage.getItem(CLAVE) ?? '[]')
    return new Set(Array.isArray(lista) ? lista : [])
  } catch {
    return new Set()
  }
}

export function marcarVistas(fechas: string[]) {
  if (!fechas.length) return
  const vistas = preguntasVistas()
  if (fechas.every((f) => vistas.has(f))) return
  fechas.forEach((f) => vistas.add(f))
  try {
    localStorage.setItem(CLAVE, JSON.stringify([...vistas].sort().slice(-90)))
  } catch {
    // no pasa nada
  }
}
