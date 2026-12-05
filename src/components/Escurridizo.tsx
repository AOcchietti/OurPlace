import { useRef, useState, type SyntheticEvent } from 'react'

const textos = ['Nada', '¿Segura?', 'Pensalo bien', 'No podés', 'Ni lo intentes', 'Jaja, no']

// La opción que no se deja elegir: se escapa cada vez que la quieren tocar
export function Escurridizo() {
  const ref = useRef<HTMLButtonElement>(null)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const [veces, setVeces] = useState(0)

  function escapar(e: SyntheticEvent) {
    e.preventDefault()
    const boton = ref.current
    const zona = boton?.parentElement
    if (!boton || !zona) return
    const ancho = zona.clientWidth - boton.offsetWidth
    const alto = zona.clientHeight - boton.offsetHeight
    setPos({ x: Math.random() * Math.max(ancho, 0), y: Math.random() * Math.max(alto, 0) })
    setVeces((v) => v + 1)
  }

  return (
    <button
      ref={ref}
      type="button"
      onPointerEnter={escapar}
      onPointerDown={escapar}
      onClick={escapar}
      style={pos ? { left: 0, top: 0, transform: `translate(${pos.x}px, ${pos.y}px)` } : { left: '50%', top: 0, transform: 'translateX(-50%)' }}
      className="absolute rounded-full border border-borde bg-white px-5 py-2.5 whitespace-nowrap text-suave transition-transform duration-200"
    >
      {textos[Math.min(veces, textos.length - 1)]}
    </button>
  )
}
