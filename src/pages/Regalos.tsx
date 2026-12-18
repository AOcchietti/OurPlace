import { IconFlower, IconGift, IconLock, IconLockOpen, IconSeeding, IconSparkles, IconTrash } from '@tabler/icons-react'
import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CambiarRol } from '../components/CambiarRol'
import { Pantalla } from '../components/Pantalla'
import { Pestanas } from '../components/Pestanas'
import { datos, useLista } from '../lib/datos'
import { boton, botonSuave, campo, tarjeta } from '../lib/estilos'
import { aTexto, fechaLarga } from '../lib/fechas'
import { festejar } from '../lib/festejo'
import { usePerfiles } from '../lib/perfiles'
import { useSesion } from '../lib/sesion'
import type { Metodo, Nivel, Regalo, Rol } from '../lib/tipos'

// OJO: no escribas regalos reales en el código. Se crean desde la propia app.
const niveles = [
  { id: 'brote', nombre: 'Brote', detalle: 'Un detallito', Icono: IconSeeding, color: 'bg-salvia-claro text-salvia' },
  { id: 'flor', nombre: 'Flor', detalle: 'Algo especial', Icono: IconFlower, color: 'bg-rosa-claro/60 text-rosa' },
  { id: 'ramo', nombre: 'Ramo', detalle: 'Un regalazo', Icono: IconGift, color: 'bg-rosa-claro text-rosa' },
  { id: 'jardin', nombre: 'Jardín', detalle: 'El top', Icono: IconSparkles, color: 'bg-rosa text-white' },
] as const

type Hacer = (accion: () => Promise<unknown>) => Promise<boolean>

type Vista = 'para-mi' | 'mios'

export function Regalos() {
  const { rol } = useSesion()
  const { lista, cargando, error, hacer } = useLista('regalos')
  const perfiles = usePerfiles()
  const nombreSuyo = perfiles.lista.find((p) => p.rol !== rol)?.nombre ?? (rol === 'autor' ? 'ella' : 'él')
  // Los dos preparan regalos: los que te hicieron a vos y los que preparaste vos
  const paraMi = lista.filter((r) => r.de !== rol)
  const mios = lista.filter((r) => r.de === rol)
  // "?preparar=1" (desde las novedades): directo al formulario
  const preparar = useSearchParams()[0].get('preparar') === '1'
  const [elegida, setElegida] = useState<Vista | null>(preparar ? 'mios' : null)
  const vista: Vista = elegida ?? (paraMi.length || !mios.length ? 'para-mi' : 'mios')
  const visibles = vista === 'para-mi' ? paraMi : mios
  const cerradosParaMi = paraMi.filter((r) => !r.abierto).length

  return (
    <Pantalla antetitulo="Tu colección" titulo="Regalos">
      <CambiarRol />
      {error && <p role="alert" className="text-sm text-rosa">{error}</p>}
      <Pestanas etiqueta="Qué regalos ver" valor={vista} elegir={setElegida} opciones={[
        { id: 'para-mi', texto: cerradosParaMi ? `Para vos (${cerradosParaMi})` : 'Para vos' },
        { id: 'mios', texto: 'Los que preparaste' },
      ]} />
      {vista === 'mios' && <Nuevo hacer={hacer} rol={rol} nombreSuyo={nombreSuyo} abrirYa={preparar} />}
      {!cargando && !visibles.length && (
        <p className="legible text-center text-sm text-suave">
          {vista === 'para-mi' ? `Cuando ${nombreSuyo} te prepare algo, va a aparecer acá.` : `Todavía no le preparaste nada a ${nombreSuyo}.`}
        </p>
      )}

      {visibles.length > 0 && niveles.map(({ id, nombre, detalle, Icono, color }) => {
        const suyos = visibles.filter((r) => r.nivel === id)
        return (
          <section key={id} className="flex flex-col gap-2 rounded-3xl border border-borde bg-fondo/85 p-3 shadow-sm backdrop-blur-md">
            <div className="flex items-center gap-3">
              <span className={`flex size-9 items-center justify-center rounded-full ${color}`}>
                <Icono size={18} aria-hidden />
              </span>
              <div>
                <h2 className="font-titulo text-lg leading-tight">{nombre}</h2>
                <p className="text-xs text-suave">{detalle}</p>
              </div>
            </div>
            {suyos.map((r) => <Tarjeta key={r.id} regalo={r} rol={rol} hacer={hacer} />)}
            {!cargando && !suyos.length && <p className="text-sm text-suave">Todavía no hay nada acá.</p>}
          </section>
        )
      })}
    </Pantalla>
  )
}

function Tarjeta({ regalo: r, rol, hacer }: { regalo: Regalo; rol: Rol; hacer: Hacer }) {
  const soyAutor = r.de === rol // lo preparé yo
  const [codigo, setCodigo] = useState('')
  const [aviso, setAviso] = useState('')
  const [abriendo, setAbriendo] = useState(false)
  const esperaFecha = r.metodo === 'fecha' && aTexto(new Date()) < r.fecha!

  async function abrir(e: FormEvent) {
    e.preventDefault()
    setAviso('')
    setAbriendo(true)
    let abierto = false
    const bien = await hacer(async () => void (abierto = await datos.abrirRegalo(r.id, codigo || undefined, rol)))
    setAbriendo(false)
    if (!bien) return
    if (abierto) festejar('confeti')
    else setAviso(r.metodo === 'codigo' ? 'Ese no es el código.' : 'Todavía no se puede abrir.')
  }

  return (
    <article className={`${tarjeta} flex flex-col gap-2`}>
      <div className="flex items-center gap-2">
        {r.abierto ? <IconLockOpen size={18} className="text-salvia" aria-label="Abierto" /> : <IconLock size={18} className="text-suave" aria-label="Cerrado" />}
        <p className="min-w-0 flex-1 break-words">{r.titulo}</p>
        {r.entregado && <span className="rounded-full bg-salvia-claro px-2 py-0.5 text-xs text-salvia">Entregado</span>}
        {soyAutor && (
          <button onClick={() => confirm(`¿Borrar "${r.titulo}"?`) && hacer(() => datos.borrarRegalo(r.id))} className="p-1 text-suave" aria-label={`Borrar ${r.titulo}`}>
            <IconTrash size={18} />
          </button>
        )}
      </div>

      {(soyAutor || r.abierto) && r.contenido && (
        <p className="rounded-xl bg-fondo p-3 whitespace-pre-wrap break-words">{r.contenido}</p>
      )}

      {soyAutor ? (
        <>
          <p className="text-sm text-suave">
            {r.abierto ? 'Ya lo abrió.' : r.metodo === 'codigo' ? `Código: ${r.codigo}` : r.metodo === 'fecha' ? `Se podrá abrir: ${fechaLarga(r.fecha!)}` : 'Puede abrirlo cuando quiera.'}
          </p>
          {r.abierto && (
            <button className={botonSuave} onClick={() => hacer(() => datos.marcarEntregado(r.id, !r.entregado))}>
              {r.entregado ? 'Marcar como pendiente' : 'Marcar como entregado'}
            </button>
          )}
        </>
      ) : !r.abierto && (esperaFecha ? (
        <p className="text-sm text-suave">Se abre el {fechaLarga(r.fecha!).toLowerCase()}.</p>
      ) : (
        <form onSubmit={abrir} className="flex flex-col gap-2">
          {r.metodo === 'codigo' && (
            <input className={campo} value={codigo} onChange={(e) => setCodigo(e.target.value)} required placeholder="Escribí el código" aria-label="Código" autoCapitalize="none" autoCorrect="off" />
          )}
          {aviso && <p role="alert" className="text-sm text-rosa">{aviso}</p>}
          <button className={boton} disabled={abriendo}>Abrir</button>
        </form>
      ))}
    </article>
  )
}

function Nuevo({ hacer, rol, nombreSuyo, abrirYa }: { hacer: Hacer; rol: Rol; nombreSuyo: string; abrirYa?: boolean }) {
  const [abierto, setAbierto] = useState(!!abrirYa)
  const [nivel, setNivel] = useState<Nivel>('brote')
  const [metodo, setMetodo] = useState<Metodo>('libre')
  const [titulo, setTitulo] = useState('')
  const [contenido, setContenido] = useState('')
  const [fecha, setFecha] = useState('2026-12-25')
  const [codigo, setCodigo] = useState('')
  const [aviso, setAviso] = useState('')
  const [guardando, setGuardando] = useState(false)

  if (!abierto) return <button className={boton} onClick={() => setAbierto(true)}>Preparar un regalo para {nombreSuyo}</button>

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!titulo.trim() || !contenido.trim()) return setAviso('Falta el nombre o lo que hay dentro.')
    if (metodo === 'codigo' && !codigo.trim()) return setAviso('Escribí el código.')
    if (metodo === 'fecha' && !fecha) return setAviso('Elegí la fecha.')
    setAviso('')
    setGuardando(true)
    const bien = await hacer(() =>
      datos.crearRegalo({
        nivel, metodo, titulo: titulo.trim(), contenido: contenido.trim(),
        fecha: metodo === 'fecha' ? fecha : undefined,
        codigo: metodo === 'codigo' ? codigo.trim() : undefined,
      }, rol),
    )
    setGuardando(false)
    if (!bien) return
    setTitulo('')
    setContenido('')
    setCodigo('')
    setAbierto(false)
  }

  return (
    <form onSubmit={enviar} className={`${tarjeta} flex flex-col gap-3`}>
      <label className="text-sm text-suave">Nivel
        <select className={campo} value={nivel} onChange={(e) => setNivel(e.target.value as Nivel)}>
          {niveles.map((n) => <option key={n.id} value={n.id}>{n.nombre}</option>)}
        </select>
      </label>
      <label className="text-sm text-suave">Nombre ({nombreSuyo} lo ve antes de abrir)
        <input className={campo} value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={60} />
      </label>
      <label className="text-sm text-suave">Lo que hay dentro: regalo, pista o cupón
        <textarea className={campo} rows={3} value={contenido} onChange={(e) => setContenido(e.target.value)} />
      </label>
      <label className="text-sm text-suave">Cómo se desbloquea
        <select className={campo} value={metodo} onChange={(e) => setMetodo(e.target.value as Metodo)}>
          <option value="libre">Cuando quiera</option>
          <option value="fecha">En una fecha</option>
          <option value="codigo">Con un código que le doy</option>
        </select>
      </label>
      {metodo === 'fecha' && <input type="date" className={campo} value={fecha} onChange={(e) => setFecha(e.target.value)} aria-label="Fecha" />}
      {metodo === 'codigo' && <input className={campo} value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="Código" aria-label="Código secreto" />}
      {aviso && <p role="alert" className="text-sm text-rosa">{aviso}</p>}
      <div className="flex gap-2">
        <button className={`${boton} flex-1`} disabled={guardando}>Guardar regalo</button>
        <button type="button" className={botonSuave} onClick={() => setAbierto(false)}>Cancelar</button>
      </div>
    </form>
  )
}
