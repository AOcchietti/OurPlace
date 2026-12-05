import { IconChristmasTree, IconHeart } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { config } from '../config'
import { aFecha, diasHasta } from '../lib/fechas'

// Años, meses y días de calendario entre dos fechas, más la hora del día
function tiempoJuntos(desde: Date, ahora: Date) {
  let anios = ahora.getFullYear() - desde.getFullYear()
  let meses = ahora.getMonth() - desde.getMonth()
  let dias = ahora.getDate() - desde.getDate()
  if (dias < 0) {
    meses--
    dias += new Date(ahora.getFullYear(), ahora.getMonth(), 0).getDate()
  }
  if (meses < 0) {
    anios--
    meses += 12
  }
  return { anios, meses, dias, horas: ahora.getHours(), minutos: ahora.getMinutes(), segundos: ahora.getSeconds() }
}

const dos = (n: number) => String(n).padStart(2, '0')
const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios)

export function Contador() {
  const [ahora, setAhora] = useState(() => new Date())
  useEffect(() => {
    const reloj = setInterval(() => setAhora(new Date()), 1000)
    return () => clearInterval(reloj)
  }, [])

  const desde = aFecha(config.juntosDesde)
  const t = tiempoJuntos(desde, ahora)
  const totalDias = -diasHasta(config.juntosDesde, ahora)
  const faltan = diasHasta(config.cuentaAtras.fecha, ahora)
  const fechaInicio = desde.toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' })

  if (totalDias < 0) return null
  const partes = [
    ...(t.anios ? [{ n: t.anios, texto: plural(t.anios, 'año', 'años') }] : []),
    { n: t.meses, texto: plural(t.meses, 'mes', 'meses') },
    { n: t.dias, texto: plural(t.dias, 'día', 'días') },
  ]

  return (
    <section aria-label="Tiempo juntos" className="flex flex-col items-center gap-2 rounded-2xl bg-rosa-claro px-4 py-5 text-center">
      <p className="flex items-center gap-1.5 text-sm text-rosa">
        <IconHeart size={16} className="latir" aria-hidden /> Juntos desde el {fechaInicio}
      </p>
      <div className="flex items-end justify-center gap-4">
        {partes.map((p) => (
          <div key={p.texto} className="flex flex-col items-center">
            <span className="font-titulo text-4xl leading-none tabular-nums">{p.n}</span>
            <span className="text-xs text-suave">{p.texto}</span>
          </div>
        ))}
      </div>
      <p className="font-titulo text-lg tabular-nums" aria-live="off">
        {dos(t.horas)} h {dos(t.minutos)} min {dos(t.segundos)} s
      </p>
      <p className="text-xs text-suave">{totalDias.toLocaleString('es-AR')} días de nosotros</p>
      {faltan > 0 && faltan <= 60 && (
        <span className="mt-1 flex items-center gap-1 rounded-full bg-white/70 px-3 py-1 text-xs text-salvia">
          <IconChristmasTree size={14} aria-hidden />
          {faltan === 1 ? 'Mañana es' : `Faltan ${faltan} días para`} {config.cuentaAtras.texto}
        </span>
      )}
      {faltan === 0 && <span className="mt-1 rounded-full bg-white/70 px-3 py-1 text-xs text-salvia">¡Feliz {config.cuentaAtras.texto}!</span>}
    </section>
  )
}
