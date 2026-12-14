import { useMemo } from 'react'
import { useLista } from './datos'
import { usePreferencias } from './preferencias'
import { useSesion } from './sesion'

// Los perfiles como los ves vos: si le pusiste un apodo al otro, se muestra ese nombre
export function usePerfiles() {
  const r = useLista('perfiles')
  const { rol } = useSesion()
  const { apodo } = usePreferencias()
  const lista = useMemo(
    () => (apodo.trim() ? r.lista.map((p) => (p.rol !== rol ? { ...p, nombre: apodo.trim() } : p)) : r.lista),
    [r.lista, apodo, rol],
  )
  return { ...r, lista }
}
