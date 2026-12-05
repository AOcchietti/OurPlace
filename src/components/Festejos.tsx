import { useEffect, useState, type CSSProperties } from 'react'
import { escucharFestejos, type TipoFestejo } from '../lib/festejo'

const paleta = ['#A8465F', '#E9A9B8', '#F2C4CF', '#C5D3C0', '#E8C27A', '#D4537E']
const hielo = ['#9DB7D5', '#B8CDE3', '#7FA3C7', '#C9DAEC']
const adornos = ['#B8323E', '#45603F', '#E8C27A', '#A8465F', '#7FA37A']
const caen = (t: TipoFestejo) => t === 'nieve' || t === 'navidad'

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
    Array.from({ length: tipo === 'confeti' ? 70 : caen(tipo) ? 42 : 24 }, (_, i) => ({
      x: Math.random() * 100,
      retraso: Math.random() * (tipo === 'confeti' ? 0.5 : caen(tipo) ? 2.2 : 1.5),
      duracion: (tipo === 'confeti' ? 2.6 : caen(tipo) ? 5.5 : 3.4) + Math.random() * (caen(tipo) ? 3 : 1.6),
      tam:
        tipo === 'globos' ? 34 + Math.random() * 24
        : tipo === 'corazones' ? 16 + Math.random() * 22
        : caen(tipo) ? 12 + Math.random() * 16
        : 7 + Math.random() * 6,
      color: (tipo === 'nieve' ? hielo : tipo === 'navidad' ? adornos : paleta)[i % (tipo === 'nieve' ? hielo : tipo === 'navidad' ? adornos : paleta).length],
      forma: tipo === 'navidad' ? (['copo', 'estrella', 'bolita'] as const)[i % 3] : 'copo',
      deriva: (Math.random() - 0.5) * 140,
      giro: (Math.random() - 0.5) * 900,
    })),
  )

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {piezas.map((p, i) => (
        <span
          key={i}
          className={tipo === 'confeti' ? 'caer' : caen(tipo) ? 'nevar' : 'subir'}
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
          {caen(tipo) && p.forma === 'copo' && (
            <svg viewBox="0 0 24 24" width="100%" fill="none" stroke={p.color} strokeWidth="1.8" strokeLinecap="round">
              <path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M12 5l-2-2M12 5l2-2M12 19l-2 2M12 19l2 2M6 8.5l-2.7-.3M6 8.5l-1 -2.5M18 15.5l2.7.3M18 15.5l1 2.5M6 15.5l-2.7.3M6 15.5l-1 2.5M18 8.5l2.7-.3M18 8.5l1-2.5" />
            </svg>
          )}
          {caen(tipo) && p.forma === 'estrella' && (
            <svg viewBox="0 0 24 24" width="100%">
              <path d="M12 2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7z" fill="#E8C27A" />
            </svg>
          )}
          {caen(tipo) && p.forma === 'bolita' && (
            <svg viewBox="0 0 24 28" width="100%">
              <rect x="9" y="1" width="6" height="5" rx="1" fill="#C9A85C" />
              <circle cx="12" cy="16" r="10" fill={p.color} />
              <ellipse cx="8.5" cy="12.5" rx="2.5" ry="3.5" fill="#fff" opacity=".35" />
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
