import { useEffect, useState, type CSSProperties } from 'react'
import { escucharFestejos, type TipoFestejo } from '../lib/festejo'

const paleta = ['#A8465F', '#E9A9B8', '#F2C4CF', '#C5D3C0', '#E8C27A', '#D4537E']

export function Festejos() {
  const [activos, setActivos] = useState<{ id: number; tipo: TipoFestejo }[]>([])

  useEffect(
    () =>
      escucharFestejos((tipo) => {
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
        const id = Date.now() + Math.random()
        setActivos((a) => [...a.slice(-2), { id, tipo }])
        setTimeout(() => setActivos((a) => a.filter((x) => x.id !== id)), 6500)
      }),
    [],
  )

  return (
    <>
      {activos.map((f) => (
        <Lluvia key={f.id} tipo={f.tipo} />
      ))}
    </>
  )
}

function Lluvia({ tipo }: { tipo: TipoFestejo }) {
  const [piezas] = useState(() =>
    Array.from({ length: tipo === 'confeti' ? 70 : 22 }, (_, i) => ({
      x: Math.random() * 100,
      retraso: Math.random() * (tipo === 'confeti' ? 0.5 : 1.5),
      duracion: (tipo === 'confeti' ? 2.6 : 3.4) + Math.random() * 1.6,
      tam: tipo === 'globos' ? 34 + Math.random() * 24 : tipo === 'corazones' ? 16 + Math.random() * 22 : 7 + Math.random() * 6,
      color: paleta[i % paleta.length],
      deriva: (Math.random() - 0.5) * 140,
      giro: (Math.random() - 0.5) * 900,
    })),
  )

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {piezas.map((p, i) => (
        <span
          key={i}
          className={tipo === 'confeti' ? 'caer' : 'subir'}
          style={{
            left: `${p.x}%`,
            width: p.tam,
            animationDelay: `${p.retraso}s`,
            animationDuration: `${p.duracion}s`,
            '--deriva': `${p.deriva}px`,
            '--giro': `${p.giro}deg`,
          } as CSSProperties}
        >
          {tipo === 'corazones' && (
            <svg viewBox="0 0 24 24" width="100%">
              <path d="M12 21s-7.5-4.6-9.6-9.2C.8 8.2 3 4.5 6.6 4.5c2.1 0 3.6 1.2 5.4 3.2 1.8-2 3.3-3.2 5.4-3.2 3.6 0 5.8 3.7 4.2 7.3C19.5 16.4 12 21 12 21z" fill={p.color} />
            </svg>
          )}
          {tipo === 'globos' && (
            <svg viewBox="0 0 40 72" width="100%">
              <ellipse cx="20" cy="20" rx="17" ry="20" fill={p.color} />
              <ellipse cx="13" cy="12" rx="4" ry="6" fill="#fff" opacity=".35" />
              <path d="M17 40h6l-3 4z" fill={p.color} />
              <path d="M20 44c-3 8 3 14 0 27" stroke="#85616C" strokeWidth="1" fill="none" />
            </svg>
          )}
          {tipo === 'confeti' && (
            <span className="block rounded-[2px]" style={{ height: p.tam * 0.45, background: p.color }} />
          )}
        </span>
      ))}
    </div>
  )
}
