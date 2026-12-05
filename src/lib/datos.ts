import { useCallback, useEffect, useState } from 'react'
import { datosLocales } from './local'
import { datosRemotos } from './remoto'
import { supabase } from './supabase'
import type { Carta, Evento, Foto, Juego, Marca, Perfil, PerfilNuevo, Plan, Regalo, RegaloNuevo, Rol, Tabla } from './tipos'

export type Datos = {
  eventos(): Promise<Evento[]>
  crearEvento(e: Omit<Evento, 'id'>): Promise<void>
  borrarEvento(id: string): Promise<void>
  planes(): Promise<Plan[]>
  crearPlan(texto: string): Promise<void>
  editarPlan(id: string, texto: string): Promise<void>
  borrarPlan(id: string): Promise<void>
  regalos(): Promise<Regalo[]>
  crearRegalo(r: RegaloNuevo): Promise<void>
  borrarRegalo(id: string): Promise<void>
  marcarEntregado(id: string, entregado: boolean): Promise<void>
  abrirRegalo(id: string, codigo?: string): Promise<boolean>
  fotos(): Promise<Foto[]>
  subirFoto(grande: Blob, mini: Blob): Promise<void>
  borrarFoto(id: string): Promise<void>
  cartas(): Promise<Carta[]>
  crearCarta(c: Pick<Carta, 'cuando' | 'contenido'>): Promise<void>
  borrarCarta(id: string): Promise<void>
  abrirCarta(id: string): Promise<void>
  records(): Promise<Marca[]>
  guardarRecord(juego: Juego, valor: number, rol: Rol): Promise<void>
  perfiles(): Promise<Perfil[]>
  guardarPerfil(p: PerfilNuevo, foto: Blob | null): Promise<void>
  escuchar(tabla: Tabla, alCambiar: () => void): () => void
}

export const datos: Datos = supabase ? datosRemotos(supabase) : datosLocales

// Carga una lista, la mantiene al día y recoge los errores
export function useLista<T extends Tabla>(tabla: T) {
  type Elemento = Awaited<ReturnType<Datos[T]>>[number]
  const [lista, setLista] = useState<Elemento[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  const recargar = useCallback(async () => {
    try {
      setLista((await datos[tabla]()) as Elemento[])
      setError('')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setCargando(false)
    }
  }, [tabla])

  useEffect(() => {
    recargar()
    const dejar = datos.escuchar(tabla, recargar)
    // Al volver a la app se vuelve a pedir todo
    const alVolver = () => document.visibilityState === 'visible' && recargar()
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      dejar()
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [tabla, recargar])

  async function hacer(accion: () => Promise<unknown>): Promise<boolean> {
    try {
      await accion()
      await recargar()
      return true
    } catch (e) {
      setError((e as Error).message)
      return false
    }
  }

  return { lista, cargando, error, hacer }
}

export const ordenarEventos = (lista: Evento[]) =>
  [...lista].sort((a, b) => (a.fecha + (a.hora ?? '')).localeCompare(b.fecha + (b.hora ?? '')))
