import { IconEye, IconEyeOff, IconFlower } from '@tabler/icons-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { config } from '../config'
import { boton, botonSuave, campo, tarjeta } from '../lib/estilos'
import { SesionContext } from '../lib/sesion'
import { supabase } from '../lib/supabase'
import type { Rol } from '../lib/tipos'
import { Pantalla } from './Pantalla'

// Decide quién está usando la app antes de enseñar nada
export function Acceso({ children }: { children: ReactNode }) {
  return supabase ? <ConCuenta>{children}</ConCuenta> : <ModoPrueba>{children}</ModoPrueba>
}

function ModoPrueba({ children }: { children: ReactNode }) {
  const [rol, cambiarRol] = useState<Rol>('autor')
  return <SesionContext.Provider value={{ rol, cambiarRol }}>{children}</SesionContext.Provider>
}

function ConCuenta({ children }: { children: ReactNode }) {
  const db = supabase!
  const [usuario, setUsuario] = useState<string | null | undefined>(undefined)
  const [rol, setRol] = useState<Rol | null | undefined>(undefined)
  const [fallo, setFallo] = useState(false)
  const salir = () => void db.auth.signOut()

  useEffect(() => {
    const { data } = db.auth.onAuthStateChange((_, sesion) => setUsuario(sesion?.user.id ?? null))
    return () => data.subscription.unsubscribe()
  }, [db])

  useEffect(() => {
    setRol(undefined)
    setFallo(false)
    if (!usuario) return
    let vigente = true
    db.from('miembros').select('rol').eq('user_id', usuario).maybeSingle().then(({ data, error }) => {
      if (!vigente) return
      if (error) setFallo(true)
      else setRol((data?.rol as Rol) ?? null)
    })
    return () => void (vigente = false)
  }, [db, usuario])

  if (usuario === null) return <Entrar />
  if (fallo || rol === null)
    return (
      <Pantalla antetitulo="Vaya" titulo={config.nombreApp}>
        <p className={tarjeta}>
          {fallo ? 'No se pudo conectar. Cerrá la app y volvé a abrirla.' : 'Esta cuenta no tiene acceso.'}
        </p>
        <button className={botonSuave} onClick={salir}>Cerrar sesión</button>
      </Pantalla>
    )
  if (!rol) return <p className="p-8 text-center text-suave">Cargando…</p>
  return <SesionContext.Provider value={{ rol, salir }}>{children}</SesionContext.Provider>
}

type Modo = 'entrar' | 'registro'
const FALTA_SQL = 'A la app le falta un paso de configuración: ejecutá supabase/registro.sql en Supabase.'

// Traduce los errores de Supabase a algo que se entienda
function errorDeRegistro(error: { code?: string; message: string }): string {
  const { code = '', message } = error
  if (code === 'user_already_exists' || /already registered/i.test(message)) return 'Ese mail ya tiene cuenta. Entrá con tu contraseña.'
  if (code === 'weak_password') return 'Esa contraseña es muy fácil. Probá con otra más larga.'
  if (code === 'signup_disabled' || /signups not allowed/i.test(message)) return 'Los registros están cerrados. Hay que activarlos en Supabase.'
  if (code === 'email_address_invalid' || /email.*invalid|invalid.*email/i.test(message)) return 'Ese mail no parece válido.'
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit') return 'Demasiados intentos seguidos. Esperá un ratito y probá de nuevo.'
  return 'No se pudo crear la cuenta. Este rincón es solo para dos.'
}

function Entrar() {
  const db = supabase!
  const [modo, setModo] = useState<Modo>('entrar')
  const [registroAbierto, setRegistroAbierto] = useState(false)
  const [correo, setCorreo] = useState('')
  const [clave, setClave] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [verClave, setVerClave] = useState(false)
  const registro = modo === 'registro'

  // Si ya están las dos cuentas, no se ofrece crear otra
  useEffect(() => {
    db.rpc('estado_registro').then(({ data, error }) => setRegistroAbierto(!!error || data !== 'completo'))
  }, [db])

  function cambiarModo(nuevo: Modo) {
    setModo(nuevo)
    setError('')
  }

  async function entrar() {
    const { error } = await db.auth.signInWithPassword({ email: correo.trim(), password: clave })
    if (error) setError('No pudimos entrar. Revisá el mail y la contraseña.')
  }

  async function registrarse() {
    if (clave.length < 6) return setError('La contraseña tiene que tener al menos 6 caracteres.')
    const estado = await db.rpc('estado_registro', { p_mail: correo.trim() })
    if (estado.error) return setError(FALTA_SQL)
    if (estado.data === 'completo') {
      setRegistroAbierto(false)
      setModo('entrar')
      return setError('Este rincón ya tiene a sus dos personas. Entrá con tu cuenta.')
    }
    if (estado.data === 'no_invitada') return setError('Ese mail no está invitado a este rincón. Probá con otro.')
    const { data, error } = await db.auth.signUp({ email: correo.trim(), password: clave })
    if (error) return setError(errorDeRegistro(error))
    // Con "Confirm email" activado en Supabase no hay sesión hasta confirmar el mail
    if (!data.session) setError('Te mandamos un mail para confirmar la cuenta. Abrilo y después entrá desde acá.')
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setError('')
    setEnviando(true)
    try {
      await (registro ? registrarse() : entrar())
    } catch {
      setError('No se pudo conectar. Revisá tu conexión y probá de nuevo.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-5 px-6 py-10">
      <header className="flex flex-col items-center gap-2 text-center">
        <span className="flex size-20 items-center justify-center rounded-full bg-rosa-claro text-rosa">
          <IconFlower size={40} stroke={1.4} aria-hidden />
        </span>
        <h1 className="font-titulo text-3xl">{config.nombreApp}</h1>
        <p className="text-sm text-suave">{registro ? 'Creá tu cuenta para entrar' : 'Solo para nosotros dos'}</p>
      </header>
      <form key={modo} onSubmit={enviar} className={`${tarjeta} entrar flex flex-col gap-3`}>
        <input className={campo} type="email" autoComplete={registro ? 'email' : 'username'} required placeholder="Mail" aria-label="Mail" value={correo} onChange={(e) => setCorreo(e.target.value)} />
        <div className="relative">
          <input className={`${campo} pr-11`} type={verClave ? 'text' : 'password'} autoComplete={registro ? 'new-password' : 'current-password'} autoCapitalize="none" autoCorrect="off" required placeholder={registro ? 'Elegí una contraseña' : 'Contraseña'} aria-label="Contraseña" value={clave} onChange={(e) => setClave(e.target.value)} />
          <button type="button" onClick={() => setVerClave(!verClave)} className="absolute inset-y-0 right-0 px-3 text-suave" aria-label={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
            {verClave ? <IconEyeOff size={18} /> : <IconEye size={18} />}
          </button>
        </div>
        {registro && <p className="-mt-1 text-xs text-suave">Mínimo 6 caracteres. Tocá el ojito para ver lo que escribiste.</p>}
        {error && <p role="alert" className="text-sm text-rosa">{error}</p>}
        <button className={boton} disabled={enviando}>
          {registro ? (enviando ? 'Creando tu cuenta…' : 'Crear cuenta') : enviando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
      {registro ? (
        <p className="text-center text-sm text-suave">
          ¿Ya tenés cuenta?{' '}
          <button type="button" onClick={() => cambiarModo('entrar')} className="text-rosa underline">Entrá</button>
        </p>
      ) : (
        registroAbierto && (
          <p className="text-center text-sm text-suave">
            ¿Es tu primera vez?{' '}
            <button type="button" onClick={() => cambiarModo('registro')} className="text-rosa underline">Creá tu cuenta</button>
          </p>
        )
      )}
    </main>
  )
}
