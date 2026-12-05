// "recién", "hace 5 min", "ayer"…
export function haceCuanto(iso: string, ahora = new Date()): string {
  const fecha = new Date(iso)
  const minutos = Math.floor((ahora.getTime() - fecha.getTime()) / 60000)
  if (minutos < 1) return 'recién'
  if (minutos < 60) return `hace ${minutos} min`
  const horas = Math.floor(minutos / 60)
  if (horas < 24 && fecha.getDate() === ahora.getDate()) return `hace ${horas} h`
  const ayer = new Date(ahora)
  ayer.setDate(ahora.getDate() - 1)
  if (fecha.toDateString() === ayer.toDateString()) return 'ayer'
  return fecha.toLocaleDateString('es-AR', { day: 'numeric', month: 'long' })
}
