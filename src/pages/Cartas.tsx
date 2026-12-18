import { IconMail, IconMailOpened, IconMicrophone, IconTrash, IconX } from '@tabler/icons-react'
import { useEffect, useState, type FormEvent } from 'react'
import { CambiarRol } from '../components/CambiarRol'
import { Grabadora } from '../components/Grabadora'
import { Pantalla } from '../components/Pantalla'
import { Pestanas } from '../components/Pestanas'
import { datos, useLista } from '../lib/datos'
import { boton, botonSuave, campo, tarjeta } from '../lib/estilos'
import { diaDe } from '../lib/fechas'
import { festejar } from '../lib/festejo'
import { usePerfiles } from '../lib/perfiles'
import { useSesion } from '../lib/sesion'
import type { Carta, Rol } from '../lib/tipos'

// "enojada" o "enojado" según para quién es la carta
const ideas = (paraElla: boolean) => [
  'estés triste',
  'me extrañes',
  'no puedas dormir',
  'necesites reírte',
  'tengas un mal día',
  paraElla ? 'estés enojada conmigo' : 'estés enojado conmigo',
  'quieras saber cuánto te quiero',
]

type Vista = 'para-mi' | 'mias'

export function Cartas() {
  const { rol } = useSesion()
  const { lista, cargando, error, hacer } = useLista('cartas')
  const perfiles = usePerfiles()
  const nombreSuyo = perfiles.lista.find((p) => p.rol !== rol)?.nombre ?? (rol === 'autor' ? 'ella' : 'él')
  const [leyendo, setLeyendo] = useState<Carta | null>(null)
  // Los dos escriben cartas: las que te escribieron a vos y las que escribiste vos
  const paraMi = lista.filter((c) => c.de !== rol)
  const mias = lista.filter((c) => c.de === rol)
  const [elegida, setElegida] = useState<Vista | null>(null)
  const vista: Vista = elegida ?? (paraMi.length || !mias.length ? 'para-mi' : 'mias')
  const soyAutor = vista === 'mias' // las escribí yo

  async function abrir(c: Carta) {
    setLeyendo(c)
    if (c.de === rol || c.abiertaEn) return
    festejar('corazones')
    await hacer(() => datos.abrirCarta(c.id, rol))
  }

  const cerradas = paraMi.filter((c) => !c.abiertaEn)
  const abiertas = paraMi.filter((c) => c.abiertaEn)
  const grupos = soyAutor ? [{ titulo: '', cartas: mias }] : [
    { titulo: '', cartas: cerradas },
    { titulo: 'Ya abiertas', cartas: abiertas },
  ]
  const vacia = soyAutor ? !mias.length : !paraMi.length

  return (
    <Pantalla volver={{ a: '/', texto: 'Inicio' }} antetitulo={soyAutor ? `Cartas para ${nombreSuyo}` : 'Cartas para vos'} titulo="Abrime cuando…">
      <CambiarRol />
      {error && <p role="alert" className="text-sm text-rosa">{error}</p>}
      <Pestanas etiqueta="Qué cartas ver" valor={vista} elegir={setElegida} opciones={[
        { id: 'para-mi', texto: cerradas.length ? `Para vos (${cerradas.length})` : 'Para vos' },
        { id: 'mias', texto: 'Las que escribiste' },
      ]} />
      {soyAutor && <Escribir hacer={hacer} rol={rol} />}
      {!cargando && vacia && (
        <p className="legible text-center text-sm text-suave">
          {soyAutor ? `Todavía no le escribiste ninguna a ${nombreSuyo}.` : `Cuando ${nombreSuyo} te escriba una, va a aparecer acá.`}
        </p>
      )}

      {grupos.map(({ titulo, cartas }) =>
        cartas.length ? (
          <section key={titulo} className="flex flex-col gap-2">
            {titulo && <h2 className="legible mt-2 font-titulo text-lg">{titulo}</h2>}
            {cartas.map((c) => (
              <div key={c.id} className="flex items-center gap-3 rounded-2xl border border-borde bg-white">
                <button onClick={() => abrir(c)} className="flex min-w-0 flex-1 items-center gap-3 p-4 text-left">
                  <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${c.abiertaEn ? 'bg-salvia-claro text-salvia' : 'bg-rosa-claro text-rosa'}`}>
                    {c.abiertaEn ? <IconMailOpened size={20} aria-hidden /> : <IconMail size={20} aria-hidden />}
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1 break-words">…{c.cuando}{c.audio && <IconMicrophone size={15} className="shrink-0 text-rosa" aria-label="Tiene audio" />}</span>
                    <span className="block text-sm text-suave">
                      {soyAutor
                        ? c.abiertaEn ? `La abrió el ${diaDe(c.abiertaEn)}` : 'Sin abrir'
                        : c.abiertaEn ? `Abierta el ${diaDe(c.abiertaEn)}` : 'Abrila solo cuando sea el momento'}
                    </span>
                  </span>
                </button>
                {soyAutor && (
                  <button onClick={() => confirm('¿Borrar esta carta?') && hacer(() => datos.borrarCarta(c.id))} className="p-4 pl-0 text-suave" aria-label={`Borrar la carta de ${c.cuando}`}>
                    <IconTrash size={18} />
                  </button>
                )}
              </div>
            ))}
          </section>
        ) : null,
      )}

      {leyendo && <Lectura carta={leyendo} cerrar={() => setLeyendo(null)} />}
    </Pantalla>
  )
}

function Lectura({ carta, cerrar }: { carta: Carta; cerrar: () => void }) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && cerrar()
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [cerrar])

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="titulo-carta" onClick={cerrar} className="fixed inset-0 z-20 flex items-center justify-center bg-tinta/40 p-4">
      <article onClick={(e) => e.stopPropagation()} className="aparecer-rapido relative flex max-h-[85dvh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-2xl bg-white p-6 pt-8">
        <button onClick={cerrar} className="absolute top-3 right-3 p-2 text-suave" aria-label="Cerrar">
          <IconX size={20} />
        </button>
        <h2 id="titulo-carta" className="pr-6 font-titulo text-xl text-rosa">Abrime cuando {carta.cuando}</h2>
        {carta.audio && <audio src={carta.audio} controls autoPlay className="w-full" />}
        {carta.contenido && <p className="font-titulo text-lg leading-relaxed break-words whitespace-pre-wrap">{carta.contenido}</p>}
      </article>
    </div>
  )
}

function Escribir({ hacer, rol }: { hacer: (accion: () => Promise<unknown>) => Promise<boolean>; rol: Rol }) {
  const [abierto, setAbierto] = useState(false)
  const [cuando, setCuando] = useState('')
  const [contenido, setContenido] = useState('')
  const [audio, setAudio] = useState<Blob | null>(null)
  const [aviso, setAviso] = useState('')
  const [guardando, setGuardando] = useState(false)

  if (!abierto) return <button className={boton} onClick={() => setAbierto(true)}>Escribir una carta</button>

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!cuando.trim()) return setAviso('Completá "Abrime cuando…".')
    if (!contenido.trim() && !audio) return setAviso('Escribí algo o grabá un audio.')
    setAviso('')
    setGuardando(true)
    const bien = await hacer(() => datos.crearCarta({ cuando: cuando.trim(), contenido: contenido.trim() }, audio ?? undefined, rol))
    setGuardando(false)
    if (!bien) return
    setCuando('')
    setContenido('')
    setAudio(null)
    setAbierto(false)
  }

  return (
    <form onSubmit={enviar} className={`${tarjeta} flex flex-col gap-3`}>
      <label className="text-sm text-suave">
        Abrime cuando…
        <input className={campo} value={cuando} onChange={(e) => setCuando(e.target.value)} maxLength={60} placeholder="me extrañes" />
      </label>
      <div className="flex flex-wrap gap-1.5" aria-label="Ideas">
        {ideas(rol === 'autor').map((i) => (
          <button key={i} type="button" onClick={() => setCuando(i)} className="rounded-full bg-rosa-claro/60 px-3 py-1 text-xs text-rosa">
            {i}
          </button>
        ))}
      </div>
      <label className="text-sm text-suave">
        La carta
        <textarea className={`${campo} font-titulo`} rows={8} maxLength={5000} value={contenido} onChange={(e) => setContenido(e.target.value)} />
      </label>
      <Grabadora audio={audio} cambiar={setAudio} />
      {aviso && <p role="alert" className="text-sm text-rosa">{aviso}</p>}
      <div className="flex gap-2">
        <button className={`${boton} flex-1`} disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar carta'}</button>
        <button type="button" className={botonSuave} onClick={() => setAbierto(false)}>Cancelar</button>
      </div>
    </form>
  )
}
