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

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    const respuesta = await supabase!.auth.signInWithPassword({ email: correo.trim(), password: clave })
    setEnviando(false)
    if (respuesta.error) setError('No se ha podido entrar. Revisa el correo y la contraseña.')
  }

  return (
    <Pantalla antetitulo="Solo para nosotros" titulo={config.nombreApp}>
      <form onSubmit={enviar} className={`${tarjeta} flex flex-col gap-3`}>
        <input className={campo} type="email" autoComplete="username" required placeholder="Correo" aria-label="Correo" value={correo} onChange={(e) => setCorreo(e.target.value)} />
        <input className={campo} type="password" autoComplete="current-password" required placeholder="Contraseña" aria-label="Contraseña" value={clave} onChange={(e) => setClave(e.target.value)} />
        {error && <p role="alert" className="text-sm text-rosa">{error}</p>}
        <button className={boton} disabled={enviando}>Entrar</button>
      </form>
    </Pantalla>
  )
}
