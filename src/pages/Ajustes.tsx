import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Pantalla } from '../components/Pantalla'
import { config } from '../config'
import { useCartel } from '../lib/cartel'
import { datos, useLista } from '../lib/datos'
import { boton, botonSuave, campo, tarjeta } from '../lib/estilos'
import { cambiarPreferencias, usePreferencias, type EstiloFondo, type Intensidad } from '../lib/preferencias'
import { useSesion } from '../lib/sesion'
import { sonar } from '../lib/sonidos'
import { supabase } from '../lib/supabase'
import type { Cartel } from '../lib/tipos'
import { ActivarNotificaciones } from './Avisos'

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className={`${tarjeta} flex flex-col gap-3`}>
      <h2 className="font-titulo text-lg">{titulo}</h2>
      {children}
    </section>
  )
}

function Opciones<T extends string | number | boolean>({ etiqueta, valor, opciones, elegir }: {
  etiqueta: string
  valor: T
  opciones: { valor: T; texto: string }[]
  elegir: (v: T) => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm text-suave">{etiqueta}</span>
      <div role="radiogroup" aria-label={etiqueta} className="flex rounded-full bg-rosa-claro/70 p-1">
        {opciones.map((o) => (
          <button key={String(o.valor)} type="button" role="radio" aria-checked={o.valor === valor} onClick={() => elegir(o.valor)}
            className={`flex-1 rounded-full py-2 text-sm transition-colors ${o.valor === valor ? 'bg-white text-rosa shadow-sm' : 'text-suave'}`}>
            {o.texto}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Ajustes() {
  const { rol, salir } = useSesion()
  const pref = usePreferencias()
  const albumes = useLista('albumes')

  return (
    <Pantalla volver={{ a: '/', texto: 'Inicio' }} antetitulo="Tu rincón, a tu gusto" titulo="Ajustes">
      <Seccion titulo="Sonidos">
        <Opciones etiqueta="Efectos de sonido" valor={pref.sonido} elegir={(sonido) => cambiarPreferencias({ sonido })}
          opciones={[{ valor: true, texto: 'Prendidos' }, { valor: false, texto: 'Apagados' }]} />
        {pref.sonido && (
          <Opciones etiqueta="Volumen" valor={pref.volumen} elegir={(volumen) => { cambiarPreferencias({ volumen }); sonar('notificacion') }}
            opciones={[{ valor: 0.3, texto: 'Bajito' }, { valor: 0.6, texto: 'Medio' }, { valor: 1, texto: 'Fuerte' }]} />
        )}
        {pref.sonido && <button type="button" className={botonSuave} onClick={() => sonar('exito')}>Probar</button>}
        <p className="text-xs text-suave">En el iPhone, con el botón de silencio activado no suena nada.</p>
      </Seccion>

      <Seccion titulo="Fondo de fotos">
        <Opciones<EstiloFondo> etiqueta="Estilo" valor={pref.fondo} elegir={(fondo) => cambiarPreferencias({ fondo })}
          opciones={[{ valor: 'collage', texto: 'Collage' }, { valor: 'foto', texto: 'Una foto' }, { valor: 'nada', texto: 'Sin fondo' }]} />
        {pref.fondo !== 'nada' && (
          <>
            <Opciones<Intensidad> etiqueta="Cuánto se ve" valor={pref.intensidad} elegir={(intensidad) => cambiarPreferencias({ intensidad })}
              opciones={[{ valor: 'suave', texto: 'Suave' }, { valor: 'normal', texto: 'Normal' }, { valor: 'fuerte', texto: 'Mucho' }]} />
            <label className="flex flex-col gap-1.5 text-sm text-suave">
              Qué fotos
              <select className={campo} value={pref.album ?? ''} onChange={(e) => cambiarPreferencias({ album: e.target.value || null })}>
                <option value="">Todas las fotos de la galería</option>
                {albumes.lista.map((a) => <option key={a.id} value={a.id}>Álbum: {a.nombre} ({a.fotos.length})</option>)}
              </select>
            </label>
          </>
        )}
        <p className="text-xs text-suave">Esto se guarda solo en este celular.</p>
      </Seccion>

      <Seccion titulo="Notificaciones">
        <ActivarNotificaciones conPrueba />
      </Seccion>

      {rol === 'autor' && <CartelAdmin />}
      {rol === 'autor' && (
        <Seccion titulo="Bienvenida">
          <Link to="/bienvenida" className={`${botonSuave} text-center`}>Ver la bienvenida que le sale a ella</Link>
        </Seccion>
      )}

      <Seccion titulo="Cuenta">
        {supabase && <CambiarClave />}
        {salir && <button type="button" className={botonSuave} onClick={() => confirm('¿Cerrar sesión en este celular?') && salir()}>Cerrar sesión</button>}
        {!supabase && <p className="text-sm text-suave">Modo de prueba: todo se guarda solo en este dispositivo.</p>}
      </Seccion>
      <p className="text-center text-xs text-suave">{config.nombreApp} · hecho con amor</p>
    </Pantalla>
  )
}

// Solo para quien creó la app: el cartel debajo del contador
function CartelAdmin() {
  const { cartel, cargando } = useCartel()
  const conf = useLista('configuracion')
  const [borrador, ponerBorrador] = useState<Cartel>(cartel)
  const [listo, setListo] = useState('')
  const tocado = useRef(false) // si ya cambiaste algo, que no lo pise lo que llega de la base
  const setBorrador = (c: Cartel) => {
    tocado.current = true
    ponerBorrador(c)
  }
  useEffect(() => {
    if (!cargando && !tocado.current) ponerBorrador(cartel)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cargando])

  async function guardar(e: FormEvent) {
    e.preventDefault()
    const valor: Cartel = { texto: borrador.texto.trim(), fecha: borrador.fecha || null, mostrar: borrador.mostrar }
    if (await conf.hacer(() => datos.guardarConfiguracion('cartel', valor))) {
      sonar('enviar')
      setListo('¡Guardado! Ya lo ven los dos.')
    }
  }
  const ejemplo = !borrador.texto.trim() ? '' : borrador.fecha ? `Faltan X días para ${borrador.texto.trim()}` : borrador.texto.trim()

  return (
    <Seccion titulo="Cartel del contador (solo vos)">
      <form onSubmit={guardar} className="flex flex-col gap-3">
        <p className="text-sm text-suave">El cartelito debajo del tiempo juntos. Con fecha cuenta los días; sin fecha muestra el texto tal cual.</p>
        <div className="flex flex-wrap gap-1.5">
          {[{ texto: 'Navidad', fecha: '2026-12-25' }, { texto: 'Año Nuevo', fecha: '2027-01-01' }, { texto: 'San Valentín', fecha: '2027-02-14' }, { texto: 'nuestro aniversario', fecha: `${new Date().getFullYear() + (new Date().getMonth() >= 5 ? 1 : 0)}-06-01` }].map((x) => (
            <button key={x.texto} type="button" onClick={() => setBorrador({ ...borrador, ...x })} className="rounded-full bg-rosa-claro/60 px-3 py-1 text-xs text-rosa">{x.texto}</button>
          ))}
        </div>
        <label className="text-sm text-suave">
          Texto
          <input className={campo} value={borrador.texto} maxLength={60} onChange={(e) => { setBorrador({ ...borrador, texto: e.target.value }); setListo('') }} placeholder="Año Nuevo" />
        </label>
        <label className="text-sm text-suave">
          Fecha (opcional)
          <input type="date" className={campo} value={borrador.fecha ?? ''} onChange={(e) => { setBorrador({ ...borrador, fecha: e.target.value || null }); setListo('') }} />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={borrador.mostrar} onChange={(e) => { setBorrador({ ...borrador, mostrar: e.target.checked }); setListo('') }} className="size-4 accent-rosa" />
          Mostrar el cartel
        </label>
        {ejemplo && borrador.mostrar && <p className="self-center rounded-full bg-rosa-claro/60 px-3 py-1 text-xs text-salvia">{ejemplo}</p>}
        {(conf.error || listo) && <p role="alert" className={`text-sm ${conf.error ? 'text-rosa' : 'text-salvia'}`}>{conf.error || listo}</p>}
        <button className={boton}>Guardar cartel</button>
      </form>
    </Seccion>
  )
}

function CambiarClave() {
  const [nueva, setNueva] = useState('')
  const [otra, setOtra] = useState('')
  const [aviso, setAviso] = useState<{ texto: string; bien: boolean } | null>(null)
  const [abierto, setAbierto] = useState(false)
  if (!abierto) return <button type="button" className={botonSuave} onClick={() => setAbierto(true)}>Cambiar la contraseña</button>

  async function cambiar(e: FormEvent) {
    e.preventDefault()
    if (nueva.length < 6) return setAviso({ texto: 'Tiene que tener al menos 6 caracteres.', bien: false })
    if (nueva !== otra) return setAviso({ texto: 'Las dos no coinciden.', bien: false })
    try {
      await datos.cambiarClave(nueva)
      setAviso({ texto: 'Listo, contraseña cambiada.', bien: true })
      setNueva('')
      setOtra('')
    } catch (error) {
      setAviso({ texto: (error as Error).message, bien: false })
    }
  }
  return (
    <form onSubmit={cambiar} className="flex flex-col gap-2">
      <input type="password" className={campo} value={nueva} onChange={(e) => setNueva(e.target.value)} placeholder="Contraseña nueva" autoComplete="new-password" aria-label="Contraseña nueva" />
      <input type="password" className={campo} value={otra} onChange={(e) => setOtra(e.target.value)} placeholder="Repetila" autoComplete="new-password" aria-label="Repetí la contraseña" />
      {aviso && <p role="alert" className={`text-sm ${aviso.bien ? 'text-salvia' : 'text-rosa'}`}>{aviso.texto}</p>}
      <button className={boton}>Cambiar</button>
    </form>
  )
}
