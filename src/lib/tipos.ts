export type Evento = { id: string; titulo: string; fecha: string; hora?: string }
export type Plan = { id: string; texto: string }
export type Nivel = 'brote' | 'flor' | 'ramo' | 'jardin'
export type Metodo = 'libre' | 'fecha' | 'codigo'
export type Regalo = {
  id: string
  nivel: Nivel
  titulo: string
  metodo: Metodo
  fecha?: string
  abierto: boolean
  entregado: boolean
  contenido?: string // solo llega si eres quien lo prepara o si ya está abierto
  codigo?: string
}
export type RegaloNuevo = Pick<Regalo, 'nivel' | 'titulo' | 'metodo' | 'fecha' | 'codigo'> & { contenido: string }
export type Rol = 'autor' | 'pareja'
export type Tabla = 'eventos' | 'planes' | 'regalos' | 'fotos' | 'cartas' | 'records' | 'perfiles' | 'valoraciones' | 'partidas' | 'avisos' | 'preguntas' | 'podio'
export type Valoracion = { eventoId: string; rol: Rol; estrellas: number; comentario: string }
export type JuegoTurnos = 'ajedrez' | 'cuatro' | 'flota' | 'memory' | 'tutifruti'
// "anulada": se dejó sin terminar a propósito y no cuenta para el podio
export type Resultado = Rol | 'empate' | 'anulada'
// Una partida terminada, para el podio: a distancia (partidas) o en un mismo celular (resultados)
export type Ganada = { juego: JuegoTurnos; ganador: Rol | 'empate'; fecha: string; juntos: boolean }
export type Partida = {
  id: string
  juego: JuegoTurnos
  estado: unknown
  turno: Rol
  ganador?: Resultado
  creadaPor: Rol
  creada: string
}
export type Aviso = { id: string; tipo: string; titulo: string; cuerpo: string; ruta: string; leido: boolean; creado: string }
export type Suscripcion = { endpoint: string; p256dh: string; auth: string }
export type Perfil = { rol: Rol; nombre: string; titulo?: string; siente?: string; busca: string[]; foto?: string; desde: string }
export type PerfilNuevo = Omit<Perfil, 'foto' | 'desde'>
export type Carta = { id: string; cuando: string; contenido: string; abiertaEn?: string }
export type Juego = 'memory' | 'memory-medio' | 'memory-dificil' | 'memory-experto'
export type Marca = { juego: Juego; rol: Rol; valor: number }
export type Foto = { id: string; url: string; mini: string; eventoId?: string }
// Pregunta del día: la respuesta del otro solo llega cuando ya respondiste la tuya
export type PreguntaDia = { fecha: string; tema: string; texto: string; respuestas: Partial<Record<Rol, string>>; respondio: Record<Rol, boolean> }
