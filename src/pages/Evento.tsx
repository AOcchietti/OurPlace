import { IconCamera, IconHourglass } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { ElegirFoto } from '../components/ElegirFoto'
import { Estrellas } from '../components/Estrellas'
import { Fotos, subirFotos } from '../components/Fotos'
import { Pantalla } from '../components/Pantalla'
import { datos, useLista } from '../lib/datos'
import { boton, campo, tarjeta } from '../lib/estilos'
import { festejar } from '../lib/festejo'
import { aTexto, diasHasta, fechaLarga } from '../lib/fechas'
import { useSesion } from '../lib/sesion'
import { usePerfiles } from '../lib/perfiles'

const opiniones = ['', 'Mmm… se puede mejorar', 'Estuvo bien', 'Muy lindo', '¡Re lindo!', '¡Inolvidable!']

export function Evento() {
  const { id } = useParams()
  const { rol } = useSesion()
  const eventos = useLista('eventos')
  const valoraciones = useLista('valoraciones')
  const fotos = useLista('fotos')
  const perfiles = usePerfiles()
  const ev = eventos.lista.find((e) => e.id === id)
  const mia = valoraciones.lista.find((v) => v.eventoId === id && v.rol === rol)
  const suya = valoraciones.lista.find((v) => v.eventoId === id && v.rol !== rol)
  const nombreSuyo = perfiles.lista.find((p) => p.rol !== rol)?.nombre ?? 'Tu pareja'
  const susFotos = fotos.lista.filter((f) => f.eventoId === id)

  const [estrellas, setEstrellas] = useState(0)
  const [comentario, setComentario] = useState('')
  const [guardado, setGuardado] = useState('')
  const [subiendo, setSubiendo] = useState('')

  // Cuando llega lo guardado, se carga en el formulario
  useEffect(() => {
    if (mia) {
      setEstrellas(mia.estrellas)
      setComentario(mia.comentario)
    }
  }, [mia?.estrellas, mia?.comentario]) // eslint-disable-line react-hooks/exhaustive-deps

  if (eventos.cargando) return null
  if (!ev)
    return (
      <Pantalla volver={{ a: '/calendario', texto: 'Calendario' }} antetitulo="Ups" titulo="Este plan ya no está">
        <p className="text-sm text-suave">Capaz que lo borraron.</p>
      </Pantalla>
    )

  const yaPaso = ev.fecha <= aTexto(new Date())
  const faltan = diasHasta(ev.fecha)
  const cambios = !!estrellas && (estrellas !== mia?.estrellas || comentario.trim() !== (mia?.comentario ?? ''))

  async function guardar() {
    const bien = await valoraciones.hacer(() => datos.guardarValoracion({ eventoId: ev!.id, estrellas, comentario: comentario.trim() }, rol))
    if (!bien) return
    setGuardado('Guardado')
    if (estrellas === 5) festejar('corazones')
    setTimeout(() => setGuardado(''), 2500)
  }

  async function subir(archivos: File[]) {
    await fotos.hacer(() => subirFotos(archivos, setSubiendo, ev!.id))
    setSubiendo('')
  }

  const error = eventos.error || valoraciones.error || fotos.error

  return (
    <Pantalla volver={{ a: '/calendario', texto: 'Calendario' }} antetitulo={`${fechaLarga(ev.fecha)}${ev.hora ? `, ${ev.hora}` : ''}`} titulo={ev.titulo}>
      {error && <p role="alert" className="text-sm text-rosa">{error}</p>}

      {!yaPaso ? (
        <div className={`${tarjeta} flex flex-col items-center gap-2 py-8 text-center`}>
          <IconHourglass size={30} className="latir text-rosa" aria-hidden />
          <p className="font-titulo text-xl">{faltan === 1 ? '¡Es mañana!' : `Faltan ${faltan} días`}</p>
          <p className="text-sm text-suave">Cuando pase, acá van a poder ponerle estrellas, un comentario y subir las fotos.</p>
        </div>
      ) : (
        <>
          <section className={`${tarjeta} flex flex-col gap-3`}>
            <h2 className="font-titulo text-lg">¿Qué tal estuvo?</h2>
            <Estrellas valor={estrellas} alCambiar={(n) => { setEstrellas(n); setGuardado('') }} />
            {!!estrellas && <p className="-mt-1 text-sm text-rosa">{opiniones[estrellas]}</p>}
            <textarea className={campo} rows={3} maxLength={500} placeholder="Contá algo del plan…" aria-label="Comentario" value={comentario} onChange={(e) => { setComentario(e.target.value); setGuardado('') }} />
            {cambios ? (
              <button className={boton} onClick={guardar}>{mia ? 'Guardar cambios' : 'Guardar'}</button>
            ) : (
              guardado && <p aria-live="polite" className="text-center text-sm text-salvia">{guardado}</p>
            )}
          </section>

          <section className={`${tarjeta} flex flex-col gap-2`}>
            <h2 className="text-sm text-suave">{nombreSuyo}</h2>
            {suya ? (
              <>
                <Estrellas valor={suya.estrellas} tam={22} />
                {suya.comentario && <p className="font-titulo text-lg whitespace-pre-wrap break-words">“{suya.comentario}”</p>}
              </>
            ) : (
              <p className="text-sm text-suave">Todavía no lo valoró.</p>
            )}
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="flex items-center gap-2 font-titulo text-lg"><IconCamera size={20} className="text-rosa" aria-hidden /> Fotos del plan</h2>
            <ElegirFoto textoCamara="Sacar foto" textoGaleria="Elegir fotos" multiple ocupado={!!subiendo} alElegir={subir} />
            {subiendo && <p aria-live="polite" className="text-center text-sm text-suave">{subiendo}</p>}
            {!fotos.cargando && !susFotos.length && <p className="text-center text-sm text-suave">Todavía no hay fotos de este plan. También van a aparecer en la galería.</p>}
            <Fotos lista={susFotos} hacer={fotos.hacer} />
          </section>
        </>
      )}
    </Pantalla>
  )
}
