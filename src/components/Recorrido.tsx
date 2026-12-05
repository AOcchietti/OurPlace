import { IconArrowLeft, IconCamera, IconCrown, IconDeviceTv, IconGift, IconHeart, IconMapPin, IconTrophy, IconX } from '@tabler/icons-react'
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { config } from '../config'
import { datos } from '../lib/datos'
import { boton, botonSuave, campo } from '../lib/estilos'
import { festejar, marcarFestejado } from '../lib/festejo'
import { reducir } from '../lib/imagen'
import type { Rol } from '../lib/tipos'
import { Avatar } from './Avatar'
import { Escurridizo } from './Escurridizo'
import { Romper } from './Romper'

const titulos = [
  { texto: 'Reina del rincón', Icono: IconCrown },
  { texto: 'Jefa de planes', Icono: IconMapPin },
  { texto: 'Fotógrafa oficial', Icono: IconCamera },
  { texto: 'Inspectora de regalos', Icono: IconGift },
  { texto: 'Campeona de memory', Icono: IconTrophy },
  { texto: 'Dueña del control remoto', Icono: IconDeviceTv },
]
const sentimientos = [
  { texto: 'Lo amo', respuesta: 'Uf, se va a poner re contento.' },
  { texto: 'Lo quiero mucho', respuesta: 'Él también te quiere. Más.' },
  { texto: 'Es un genio', respuesta: 'Eso ya lo sabíamos.' },
]
const busquedas = ['Planes juntos', 'Sorpresas', 'Fotos lindas', 'Cartas', 'Mimos', 'Ganarle al memory', 'Un poco de todo']

type Paso = 'regalo' | 'hola' | 'nombre' | 'titulo' | 'siente' | 'busca' | 'foto' | 'listo'

// La bienvenida de la primera vez. Con "prueba" no se guarda nada (vista previa para él).
export function Recorrido({ rol, prueba, alTerminar }: { rol: Rol; prueba?: boolean; alTerminar: () => void }) {
  const ella = rol === 'pareja'
  const pasos: Paso[] = ella ? ['regalo', 'hola', 'nombre', 'titulo', 'siente', 'busca', 'foto', 'listo'] : ['hola', 'nombre', 'foto', 'listo']
  const [i, setI] = useState(0)
  const paso = pasos[i]
  const [nombre, setNombre] = useState('')
  const [titulo, setTitulo] = useState('')
  const [siente, setSiente] = useState('')
  const [busca, setBusca] = useState<string[]>([])
  const [foto, setFoto] = useState<Blob | null>(null)
  const [vista, setVista] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const globos = useRef(false)

  useEffect(() => {
    if (paso === 'hola' && !globos.current) {
      globos.current = true
      festejar('globos')
    }
  }, [paso])

  useEffect(() => () => void (vista && URL.revokeObjectURL(vista)), [vista])

  const ir = (n: number) => {
    setAviso('')
    setI(Math.max(0, Math.min(n, pasos.length - 1)))
  }

  async function principal(e: FormEvent) {
    e.preventDefault()
    if (paso === 'nombre' && !nombre.trim()) return setAviso('Poné tu nombre, aunque sea un apodo.')
    if (paso === 'titulo' && !titulo) return setAviso('Elegí uno. No seas tímida.')
    if (paso === 'siente' && !siente) return setAviso('Elegí una opción (de las que se dejan).')
    if (paso === 'busca' && !busca.length) return setAviso('Elegí al menos una.')
    if (paso !== 'listo') return ir(i + 1)

    if (!prueba) {
      setOcupado(true)
      try {
        await datos.guardarPerfil(
          {
            rol,
            nombre: nombre.trim(),
            titulo: ella ? titulo : 'Desarrollador oficial',
            siente: ella ? siente : undefined,
            busca: ella ? busca : [],
          },
          foto,
        )
      } catch (error) {
        setOcupado(false)
        return setAviso((error as Error).message)
      }
    }
    marcarFestejado()
    festejar('corazones')
    alTerminar()
  }

  async function elegirFoto(e: ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0]
    e.target.value = ''
    if (!archivo) return
    try {
      const reducida = await reducir(archivo, 480, 0.85)
      setFoto(reducida)
      setVista(URL.createObjectURL(reducida))
      setAviso('')
    } catch (error) {
      setAviso((error as Error).message)
    }
  }

  const tituloFinal = ella ? titulo : 'Desarrollador oficial'
  const elegido = (activo: boolean) =>
    `rounded-2xl border transition-colors ${activo ? 'pop border-rosa bg-rosa-claro text-rosa' : 'border-borde bg-white'}`

  let contenido: ReactNode
  let accion = 'Seguir'
  switch (paso) {
    case 'regalo':
      contenido = (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <div>
            <p className="text-sm text-suave">Para vos</p>
            <h1 className="font-titulo text-3xl">Alguien te preparó algo</h1>
          </div>
          <Romper alRomper={() => ir(i + 1)} />
        </div>
      )
      break
    case 'hola':
      accion = 'Dale'
      contenido = (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <span className="latir flex size-20 items-center justify-center rounded-full bg-rosa-claro text-rosa">
            <IconHeart size={40} stroke={1.4} aria-hidden />
          </span>
          <h1 className="font-titulo text-3xl">{ella ? '¡Bienvenida a tu rincón!' : '¡Bienvenido, desarrollador!'}</h1>
          <p className="text-suave">
            {ella
              ? 'Este lugar es solo de ustedes dos: regalos, cartas, fotos, planes y algún que otro juego.'
              : 'Armemos tu perfil en un toque. Después vas a poder ver la bienvenida que le va a salir a ella.'}
          </p>
          {ella && <p className="text-suave">Antes de entrar, unas preguntitas rápidas.</p>}
        </div>
      )
      break
    case 'nombre':
      contenido = (
        <>
          <h1 className="font-titulo text-3xl">¿Cómo te llamás?</h1>
          <input className={campo} autoFocus maxLength={30} autoComplete="given-name" placeholder="Tu nombre o apodo" aria-label="Tu nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} />
          <p className="mt-6 text-center font-titulo text-4xl break-words text-rosa">Hola{nombre.trim() && `, ${nombre.trim()}`}</p>
          {nombre.trim().length > 1 && (
            <p className="entrar text-center text-sm text-suave">{ella ? 'Qué lindo nombre.' : 'Buen nombre para un desarrollador.'}</p>
          )}
        </>
      )
      break
    case 'titulo':
      contenido = (
        <>
          <div>
            <h1 className="font-titulo text-3xl">Elegí tu rol en la app</h1>
            <p className="text-suave">Es importante. Bastante.</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {titulos.map(({ texto, Icono }) => (
              <button key={texto} type="button" aria-pressed={titulo === texto} onClick={() => { setTitulo(texto); setAviso('') }} className={`${elegido(titulo === texto)} flex flex-col items-center gap-2 p-4 text-center text-sm`}>
                <Icono size={26} stroke={1.5} aria-hidden />
                {texto}
              </button>
            ))}
          </div>
        </>
      )
      break
    case 'siente': {
      const respuesta = sentimientos.find((s) => s.texto === siente)?.respuesta
      contenido = (
        <>
          <h1 className="font-titulo text-3xl">¿Qué sentís por el desarrollador de esta app?</h1>
          <div className="flex flex-col gap-2">
            {sentimientos.map((s) => (
              <button key={s.texto} type="button" aria-pressed={siente === s.texto} onClick={() => { setSiente(s.texto); setAviso('') }} className={`${elegido(siente === s.texto)} px-4 py-3`}>
                {s.texto}
              </button>
            ))}
          </div>
          <div className="relative h-32">
            <Escurridizo />
          </div>
          {respuesta && <p key={siente} className="entrar text-center font-titulo text-xl text-rosa">{respuesta}</p>}
        </>
      )
      break
    }
    case 'busca':
      contenido = (
        <>
          <div>
            <h1 className="font-titulo text-3xl">¿Qué buscás en este rincón?</h1>
            <p className="text-suave">Podés elegir varias.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {busquedas.map((b) => {
              const activa = busca.includes(b)
              return (
                <button key={b} type="button" aria-pressed={activa} onClick={() => { setBusca(activa ? busca.filter((x) => x !== b) : [...busca, b]); setAviso('') }} className={`rounded-full border px-4 py-2 transition-colors ${activa ? 'pop border-rosa bg-rosa text-white' : 'border-borde bg-white'}`}>
                  {b}
                </button>
              )
            })}
          </div>
        </>
      )
      break
    case 'foto':
      accion = foto ? 'Seguir' : ''
      contenido = (
        <>
          <div>
            <h1 className="font-titulo text-3xl">Ponele cara a tu perfil</h1>
            <p className="text-suave">Una foto para tu carnet del rincón.</p>
          </div>
          <label className="mx-auto mt-4 flex size-44 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-rosa bg-rosa-claro text-rosa">
            {vista ? (
              <img src={vista} alt="Tu foto" className="pop size-full object-cover" />
            ) : (
              <span className="flex flex-col items-center gap-1 text-sm">
                <IconCamera size={34} stroke={1.4} aria-hidden />
                Elegir foto
              </span>
            )}
            <input type="file" accept="image/*" className="sr-only" onChange={elegirFoto} aria-label="Elegir foto de perfil" />
          </label>
          {vista && <p className="text-center text-sm text-suave">Tocá la foto para cambiarla.</p>}
        </>
      )
      break
    case 'listo':
      accion = ocupado ? 'Guardando…' : prueba ? 'Terminar la vista previa' : 'Entrar a mi rincón'
      contenido = (
        <>
          <div className="text-center">
            <h1 className="font-titulo text-3xl break-words">Listo, {nombre.trim()}</h1>
            <p className="text-suave">Este es tu carnet del rincón.</p>
          </div>
          <div className="pop overflow-hidden rounded-2xl border border-borde bg-white">
            <div className="flex justify-between bg-rosa px-4 py-2 text-xs text-white">
              <span>{config.nombreApp}</span>
              <span>Carnet oficial</span>
            </div>
            <div className="flex items-center gap-4 p-4">
              <Avatar nombre={nombre} foto={vista} tam={72} />
              <div className="min-w-0">
                <p className="font-titulo text-2xl break-words">{nombre.trim()}</p>
                <p className="text-sm text-rosa">{tituloFinal}</p>
              </div>
            </div>
            <dl className="grid gap-2 border-t border-borde p-4 text-sm">
              {ella && <Dato titulo="Siente por el desarrollador" valor={siente} />}
              {ella && <Dato titulo="Busca" valor={busca.join(', ')} />}
              <Dato titulo="Miembro desde" valor={new Date().toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' })} />
            </dl>
          </div>
        </>
      )
      break
  }

  const primero = ella ? 1 : 0
  const visibles = pasos.filter((p) => p !== 'regalo')

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto bg-fondo">
      <form onSubmit={principal} className="mx-auto flex min-h-dvh max-w-sm flex-col gap-5 px-6 pt-[calc(env(safe-area-inset-top)+1.25rem)] pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
        {prueba && (
          <div className="flex items-center justify-between rounded-full bg-salvia-claro py-1 pr-1 pl-4 text-xs text-salvia">
            Vista previa: no se guarda nada
            <button type="button" onClick={alTerminar} className="p-1.5" aria-label="Salir de la vista previa"><IconX size={16} /></button>
          </div>
        )}
        {paso !== 'regalo' && (
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => ir(i - 1)} aria-label="Atrás" className={`p-1 text-suave ${i > primero ? '' : 'invisible'}`}>
              <IconArrowLeft size={20} />
            </button>
            <div className="flex flex-1 gap-1.5" aria-hidden>
              {visibles.map((p, k) => (
                <span key={p} className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${k <= visibles.indexOf(paso) ? 'bg-rosa' : 'bg-rosa-claro'}`} />
              ))}
            </div>
          </div>
        )}

        <section key={paso} className="entrar flex flex-1 flex-col gap-4">{contenido}</section>

        {aviso && <p role="alert" className="text-center text-sm text-rosa">{aviso}</p>}
        {paso !== 'regalo' && (accion ? (
          <button key="seguir" className={boton} disabled={ocupado}>{accion}</button>
        ) : (
          // Otra key: si React reusara el mismo botón, al pasar a "submit" se enviaría el formulario
          <button key="mas-tarde" type="button" className={botonSuave} onClick={() => ir(i + 1)}>Más tarde</button>
        ))}
      </form>
    </div>
  )
}

function Dato({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-suave">{titulo}</dt>
      <dd className="text-right">{valor}</dd>
    </div>
  )
}
