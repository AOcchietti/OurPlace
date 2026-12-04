import { createContext, useContext } from 'react'
import type { Rol } from './tipos'

export type Sesion = { rol: Rol; cambiarRol?: (r: Rol) => void; salir?: () => void }
export const SesionContext = createContext<Sesion>({ rol: 'pareja' })
export const useSesion = () => useContext(SesionContext)
