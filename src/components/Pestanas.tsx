// Selector de dos o más pestañas, del ancho de la pantalla (se lee bien sobre la foto de fondo)
export function Pestanas<T extends string>({ etiqueta, valor, opciones, elegir }: {
  etiqueta: string
  valor: T
  opciones: { id: T; texto: string }[]
  elegir: (v: T) => void
}) {
  return (
    <div role="tablist" aria-label={etiqueta} className="grid auto-cols-fr grid-flow-col gap-1 rounded-full border border-borde bg-fondo/85 p-1 shadow-sm backdrop-blur-md">
      {opciones.map((o) => (
        <button key={o.id} type="button" role="tab" aria-selected={valor === o.id} onClick={() => elegir(o.id)}
          className={`rounded-full px-3 py-2 text-sm transition-colors ${valor === o.id ? 'bg-rosa text-white shadow-sm' : 'text-suave'}`}>
          {o.texto}
        </button>
      ))}
    </div>
  )
}
