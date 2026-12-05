import { useState } from 'react'
import { ElegirFoto } from '../components/ElegirFoto'
import { Fotos, subirFotos } from '../components/Fotos'
import { Pantalla } from '../components/Pantalla'
import { useLista } from '../lib/datos'
import { fechaLarga } from '../lib/fechas'

export function Galeria() {
  const { lista, cargando, error, hacer } = useLista('fotos')
  const eventos = useLista('eventos')
  const [subiendo, setSubiendo] = useState('')

  async function subir(archivos: File[]) {
    await hacer(() => subirFotos(archivos, setSubiendo))
    setSubiendo('')
  }

  // Si la foto es de un plan, el visor lo muestra y lleva al plan
  const etiqueta = (f: { eventoId?: string }) => {
    const ev = eventos.lista.find((e) => e.id === f.eventoId)
    return ev && { texto: `${ev.titulo} · ${fechaLarga(ev.fecha)}`, ruta: `/calendario/${ev.id}` }
  }

  return (
    <Pantalla antetitulo="Nuestros momentos" titulo="Galería">
      <ElegirFoto textoCamara="Sacar foto" textoGaleria="Elegir fotos" multiple ocupado={!!subiendo} alElegir={subir} />
      {subiendo && <p aria-live="polite" className="text-center text-sm text-suave">{subiendo}</p>}
      {error && <p role="alert" className="text-sm text-rosa">{error}</p>}
      {!cargando && !lista.length && <p className="text-center text-sm text-suave">Todavía no hay fotos.</p>}
      <Fotos lista={lista} hacer={hacer} etiqueta={etiqueta} />
    </Pantalla>
  )
}
