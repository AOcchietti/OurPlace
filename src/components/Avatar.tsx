export function Avatar({ nombre, foto, tam = 40 }: { nombre?: string; foto?: string; tam?: number }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-fondo bg-rosa-claro font-titulo text-rosa"
      style={{ width: tam, height: tam, fontSize: tam * 0.45 }}
    >
      {foto ? <img src={foto} alt="" className="size-full object-cover" /> : (nombre?.trim()[0]?.toUpperCase() ?? '?')}
    </span>
  )
}
