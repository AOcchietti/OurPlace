import { IconPhotoPlus } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLista } from '../lib/datos'
import { tarjeta } from '../lib/estilos'

const SEGUNDOS = 5

// El "salvapantallas" del inicio: va pasando las fotos solo
export function PaseFotos() {
  const { lista, cargando, error } = useLista('fotos')
  const [paso, setPaso] = useState(0)

  useEffect(() => {
    if (lista.length < 2) return
    const reloj = setInterval(() => document.visibilityState === 'visible' && setPaso((p) => p + 1), SEGUNDOS * 1000)
    return () => clearInterval(reloj)
  }, [lista.length])

  if (error) return <p role="alert" className="text-sm text-rosa">{error}</p>
  if (cargando) return null
  if (!lista.length)
    return (
      <Link to="/galeria" className={`${tarjeta} flex flex-col items-center gap-2 py-8 text-suave`}>
        <IconPhotoPlus size={28} className="text-rosa" aria-hidden />
        Subid vuestra primera foto
      </Link>
    )

  const actual = paso % lista.length
  const anterior = (actual - 1 + lista.length) % lista.length

  return (
    <Link to="/galeria" aria-label="Nuestras fotos, abrir galería" className="relative isolate block aspect-[4/5] overflow-hidden rounded-2xl bg-rosa-claro">
      {/* Solo se descargan la foto actual y la anterior, para el fundido */}
      {lista.map((f, i) =>
        i === actual || (paso > 0 && i === anterior) ? (
          <img key={f.id} src={f.url} alt="" className={`absolute inset-0 size-full object-cover ${i === actual ? 'aparecer z-10' : ''}`} />
        ) : null,
      )}
    </Link>
  )
}
