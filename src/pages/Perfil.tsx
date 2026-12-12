import { IconPencil } from '@tabler/icons-react'
import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { Avatar } from '../components/Avatar'
import { Carnet } from '../components/Carnet'
import { ElegirFoto } from '../components/ElegirFoto'
import { Pantalla } from '../components/Pantalla'
import { datos, useLista } from '../lib/datos'
import { boton, botonSuave, campo, tarjeta } from '../lib/estilos'
import { reducir } from '../lib/imagen'
import { busquedas, sentimientos, titulos, TITULO_AUTOR } from '../lib/opcionesPerfil'
import { useSesion } from '../lib/sesion'
import { sonar } from '../lib/sonidos'
import type { Perfil as TipoPerfil } from '../lib/tipos'

// /perfil/yo o /perfil/pareja: el carnet, y el tuyo se puede editar
export function Perfil() {
  const { quien } = useParams()
  const { rol } = useSesion()
  const perfiles = useLista('perfiles')
  const mio = quien !== 'pareja'
  const perfil = perfiles.lista.find((p) => (mio ? p.rol === rol : p.rol !== rol))
  const [editando, setEditando] = useState(false)

  return (
    <Pantalla volver={{ a: '/', texto: 'Inicio' }} antetitulo={mio ? 'Tu perfil' : 'Su perfil'} titulo={perfil?.nombre ?? 'Perfil'}>
      {perfiles.error && <p role="alert" className="text-sm text-rosa">{perfiles.error}</p>}
      {!perfiles.cargando && !perfil && <p className="text-sm text-suave">{mio ? 'Todavía no completaste tu perfil.' : 'Todavía no creó su cuenta.'}</p>}
      {perfil && !editando && (
        <>
          <Carnet perfil={perfil} foto={perfil.foto} />
          {mio && (
            <button type="button" className={`${botonSuave} flex items-center justify-center gap-1.5`} onClick={() => setEditando(true)}>
              <IconPencil size={16} aria-hidden /> Editar mi perfil
            </button>
          )}
        </>
      )}
      {perfil && editando && <Editar perfil={perfil} hacer={perfiles.hacer} cerrar={() => setEditando(false)} />}
    </Pantalla>
  )
}

function Editar({ perfil, hacer, cerrar }: { perfil: TipoPerfil; hacer: (a: () => Promise<unknown>) => Promise<boolean>; cerrar: () => void }) {
  const ella = perfil.rol === 'pareja'
  const [nombre, setNombre] = useState(perfil.nombre)
  const [titulo, setTitulo] = useState(perfil.titulo ?? (ella ? '' : TITULO_AUTOR))
  const [siente, setSiente] = useState(perfil.siente ?? '')
  const [busca, setBusca] = useState<string[]>(perfil.busca)
  const [foto, setFoto] = useState<Blob | null>(null)
  const [vista, setVista] = useState(perfil.foto)
  const [aviso, setAviso] = useState('')
  const [guardando, setGuardando] = useState(false)
  const chip = (activo: boolean) => `rounded-full border px-3 py-1.5 text-sm transition-colors ${activo ? 'border-rosa bg-rosa text-white' : 'border-borde bg-white'}`

  async function elegirFoto([archivo]: File[]) {
    if (!archivo) return
    const reducida = await reducir(archivo, 480, 0.85)
    setFoto(reducida)
    setVista(URL.createObjectURL(reducida))
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!nombre.trim()) return setAviso('Poné tu nombre.')
    setGuardando(true)
    const bien = await hacer(() =>
      datos.guardarPerfil({ rol: perfil.rol, nombre: nombre.trim(), titulo: titulo.trim() || undefined, siente: ella ? siente || undefined : undefined, busca }, foto),
    )
    setGuardando(false)
    if (bien) {
      sonar('enviar')
      cerrar()
    }
  }

  return (
    <form onSubmit={guardar} className={`${tarjeta} flex flex-col gap-4`}>
      <div className="flex items-center gap-4">
        <Avatar nombre={nombre} foto={vista} tam={72} />
        <div className="flex-1">
          <ElegirFoto textoCamara="Sacar selfie" textoGaleria="Elegir foto" selfie alElegir={elegirFoto} />
        </div>
      </div>
      <label className="text-sm text-suave">
        Nombre
        <input className={campo} value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={40} />
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm text-suave">Tu rol en la app</legend>
        <div className="flex flex-wrap gap-1.5">
          {(ella ? titulos.map((t) => t.texto) : [TITULO_AUTOR]).map((t) => (
            <button key={t} type="button" aria-pressed={titulo === t} onClick={() => setTitulo(t)} className={chip(titulo === t)}>{t}</button>
          ))}
        </div>
        <input className={campo} value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={40} placeholder="O inventá uno" aria-label="Rol inventado" />
      </fieldset>
      {ella && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm text-suave">Qué sentís por el desarrollador</legend>
          <div className="flex flex-wrap gap-1.5">
            {sentimientos.map((s) => (
              <button key={s.texto} type="button" aria-pressed={siente === s.texto} onClick={() => setSiente(s.texto)} className={chip(siente === s.texto)}>{s.texto}</button>
            ))}
          </div>
        </fieldset>
      )}
      {ella && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm text-suave">Qué buscás en el rincón</legend>
          <div className="flex flex-wrap gap-1.5">
            {busquedas.map((b) => {
              const activa = busca.includes(b)
              return (
                <button key={b} type="button" aria-pressed={activa} onClick={() => setBusca(activa ? busca.filter((x) => x !== b) : [...busca, b])} className={chip(activa)}>{b}</button>
              )
            })}
          </div>
        </fieldset>
      )}
      {aviso && <p role="alert" className="text-sm text-rosa">{aviso}</p>}
      <div className="flex gap-2">
        <button className={`${boton} flex-1`} disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
        <button type="button" className={botonSuave} onClick={cerrar}>Cancelar</button>
      </div>
    </form>
  )
}
