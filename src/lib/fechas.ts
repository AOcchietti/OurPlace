// Las fechas se guardan como texto "AAAA-MM-DD" en hora local,
// así un evento no cambia de día por la zona horaria.
export function aTexto(fecha: Date): string {
  const mes = String(fecha.getMonth() + 1).padStart(2, '0')
  const dia = String(fecha.getDate()).padStart(2, '0')
  return `${fecha.getFullYear()}-${mes}-${dia}`
}

export function aFecha(texto: string): Date {
  const [a, m, d] = texto.split('-').map(Number)
  return new Date(a, m - 1, d)
}

export function diasHasta(texto: string, hoy = new Date()): number {
  const destino = aFecha(texto)
  const utc = (f: Date) => Date.UTC(f.getFullYear(), f.getMonth(), f.getDate())
  return Math.round((utc(destino) - utc(hoy)) / 86_400_000)
}

export function fechaLarga(texto: string): string {
  const t = aFecha(texto).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })
  return t.charAt(0).toUpperCase() + t.slice(1)
}

// Para marcas de tiempo completas (por ejemplo, cuándo se abrió una carta)
export function diaDe(iso: string): string {
  return new Date(iso).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' })
}
