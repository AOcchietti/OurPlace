import { IconStar, IconStarFilled } from '@tabler/icons-react'

export function Estrellas({ valor, alCambiar, tam = 30 }: { valor: number; alCambiar?: (n: number) => void; tam?: number }) {
  if (!alCambiar)
    return (
      <span className="inline-flex text-dorado" aria-label={`${valor} de 5 estrellas`}>
        {[1, 2, 3, 4, 5].map((n) => (n <= valor ? <IconStarFilled key={n} size={tam} aria-hidden /> : <IconStar key={n} size={tam} className="text-borde" aria-hidden />))}
      </span>
    )
  return (
    <div className="flex gap-1" role="radiogroup" aria-label="Estrellas">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={valor === n} aria-label={`${n} ${n === 1 ? 'estrella' : 'estrellas'}`} onClick={() => alCambiar(n)} className={`p-1 transition-transform active:scale-90 ${n <= valor ? 'pop text-dorado' : 'text-borde'}`}>
          {n <= valor ? <IconStarFilled size={tam} /> : <IconStar size={tam} stroke={1.5} />}
        </button>
      ))}
    </div>
  )
}
