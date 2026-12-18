import { useCallback, useEffect, useState } from 'react'
import { datosLocales } from './local'
import { datosRemotos } from './remoto'
import { supabase } from './supabase'
import type { Ajuste, Album, Aviso, Lectura, Mensaje, NuevoMensaje, Carta, Evento, Foto, Ganada, Juego, JuegoTurnos, Marca, Partida, Perfil, PerfilNuevo, Plan, PreguntaDia, Regalo, RegaloNuevo, Resultado, Rol, Suscripcion, Tabla, Valoracion } from './tipos'

export type Datos = {
  eventos(): Promise<Evento[]>
  crearEvento(e: Omit<Evento, 'id'>): Promise<void>
  borrarEvento(id: string): Promise<void>
  planes(): Promise<Plan[]>
  crearPlan(texto: string): Promise<void>
  editarPlan(id: string, texto: string): Promise<void>
  borrarPlan(id: string): Promise<void>
  regalos(): Promise<Regalo[]>
  crearRegalo(r: RegaloNuevo, rol: Rol): Promise<void> // el rol solo lo usa el modo de prueba (en Supabase lo pone la base)
  borrarRegalo(id: string): Promise<void>
  marcarEntregado(id: string, entregado: boolean): Promise<void>
  abrirRegalo(id: string, codigo: string | undefined, rol: Rol): Promise<boolean>
  fotos(): Promise<Foto[]>
  subirFoto(grande: Blob, mini: Blob, eventoId?: string): Promise<string> // devuelve el id de la foto nueva
  borrarFoto(id: string): Promise<void>
  cartas(): Promise<Carta[]>
  crearCarta(c: Pick<Carta, 'cuando' | 'contenido'>, audio: Blob | undefined, rol: Rol): Promise<void>
  borrarCarta(id: string): Promise<void>
  abrirCarta(id: string, rol: Rol): Promise<void>
  records(): Promise<Marca[]>
  guardarRecord(juego: Juego, valor: number, rol: Rol): Promise<void>
  perfiles(): Promise<Perfil[]>
  guardarPerfil(p: PerfilNuevo, foto: Blob | null): Promise<void>
  valoraciones(): Promise<Valoracion[]>
  guardarValoracion(v: Omit<Valoracion, 'rol'>, rol: Rol): Promise<void>
  partidas(): Promise<Partida[]>
  crearPartida(p: { juego: JuegoTurnos; estado: unknown; turno: Rol }, rol: Rol): Promise<void>
  // Devuelve false si ya no era tu turno (por ejemplo, si jugaste desde otro celular)
  jugar(id: string, cambios: { estado: unknown; turno: Rol; ganador?: Resultado }, rol: Rol): Promise<boolean>
  // Termina sin importar de quién es el turno (abandono o tiempo agotado). Con "estado" guarda también cómo quedó
  terminarPartida(id: string, ganador: Resultado, estado?: unknown): Promise<void>
  // Hundir la flota: cada uno avisa que acomodó sus barcos; cuando están los dos, arranca
  flotaLista(id: string, barcos: number[][], rol: Rol): Promise<void>
  // Juegos donde cada uno juega su parte (memory, tutifruti): guarda lo tuyo en estado[clave][rol]
  ponerEnPartida(id: string, clave: string, valor: unknown, rol: Rol): Promise<void>
  // Partida jugada en un mismo celular: solo se guarda quién ganó, para el podio
  guardarResultado(juego: JuegoTurnos, ganador: Rol | 'empate', rol: Rol): Promise<void>
  podio(): Promise<Ganada[]>

  albumes(): Promise<Album[]>
  crearAlbum(nombre: string): Promise<string>
  renombrarAlbum(id: string, nombre: string): Promise<void>
  borrarAlbum(id: string): Promise<void> // las fotos no se borran
  agregarAlAlbum(id: string, fotos: string[]): Promise<void>
  quitarDelAlbum(id: string, foto: string): Promise<void>

  configuracion(): Promise<Ajuste[]>
  guardarConfiguracion(clave: string, valor: unknown): Promise<void>
  cambiarClave(nueva: string): Promise<void> // contraseña de la cuenta
  // Chat: los últimos mensajes (del más viejo al más nuevo); "antesDe" trae los anteriores
  mensajes(antesDe?: string): Promise<Mensaje[]>
  // Texto, foto (queda también en la galería) o audio
  mandarMensaje(m: NuevoMensaje, rol: Rol): Promise<void>
  borrarMensaje(id: string): Promise<void>
  lecturas(): Promise<Lectura[]>
  // Estás mirando el chat (true) o saliste (false). Marca todo como leído.
  mirarChat(activo: boolean, rol: Rol): Promise<void>

  preguntas(): Promise<PreguntaDia[]>
  responder(fecha: string, texto: string, rol: Rol): Promise<void>
  avisos(): Promise<Aviso[]>
  marcarLeidos(ids: string[]): Promise<void>
  borrarSuscripcion(endpoint: string): Promise<void>
  guardarSuscripcion(s: Suscripcion): Promise<void>
  // Pide al servidor que mande las notificaciones pendientes al celular
  avisar(): void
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
      datos.avisar()
      return true
    } catch (e) {
      setError((e as Error).message)
      return false
    }
  }

  return { lista, cargando, error, hacer, recargar }
}

export const ordenarEventos = (lista: Evento[]) =>
  [...lista].sort((a, b) => (a.fecha + (a.hora ?? '')).localeCompare(b.fecha + (b.hora ?? '')))
