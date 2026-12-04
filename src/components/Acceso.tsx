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
          {fallo ? 'No se ha podido conectar. Cierra la app y vuelve a abrirla.' : 'Esta cuenta no tiene acceso.'}
        </p>
        <button className={botonSuave} onClick={salir}>Cerrar sesión</button>
      </Pantalla>
    )
  if (!rol) return <p className="p-8 text-center text-suave">Cargando…</p>
  return <SesionContext.Provider value={{ rol, salir }}>{children}</SesionContext.Provider>
}

function Entrar() {
  const [correo, setCorreo] = useState('')
  const [clave, setClave] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [verClave, setVerClave] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    const respuesta = await supabase!.auth.signInWithPassword({ email: correo.trim(), password: clave })
    setEnviando(false)
    if (respuesta.error) setError('No se ha podido entrar. Revisa el correo y la contraseña.')
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-5 px-6 py-10">
      <header className="flex flex-col items-center gap-2 text-center">
        <span className="flex size-20 items-center justify-center rounded-full bg-rosa-claro text-rosa">
          <IconFlower size={40} stroke={1.4} aria-hidden />
        </span>
        <h1 className="font-titulo text-3xl">{config.nombreApp}</h1>
        <p className="text-sm text-suave">Solo para nosotros dos</p>
      </header>
      <form onSubmit={enviar} className={`${tarjeta} flex flex-col gap-3`}>
        <input className={campo} type="email" autoComplete="username" required placeholder="Correo" aria-label="Correo" value={correo} onChange={(e) => setCorreo(e.target.value)} />
        <div className="relative">
          <input className={`${campo} pr-11`} type={verClave ? 'text' : 'password'} autoComplete="current-password" autoCapitalize="none" autoCorrect="off" required placeholder="Contraseña" aria-label="Contraseña" value={clave} onChange={(e) => setClave(e.target.value)} />
          <button type="button" onClick={() => setVerClave(!verClave)} className="absolute inset-y-0 right-0 px-3 text-suave" aria-label={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
            {verClave ? <IconEyeOff size={18} /> : <IconEye size={18} />}
          </button>
        </div>
        {error && <p role="alert" className="text-sm text-rosa">{error}</p>}
        <button className={boton} disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </main>
  )
}
