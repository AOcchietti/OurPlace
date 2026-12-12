// El cartel chiquito debajo del contador ("Faltan 13 días para Navidad"). Lo cambia el autor desde Ajustes.
import { config } from '../config'
import { useLista } from './datos'
import type { Cartel } from './tipos'

export const cartelPorDefecto: Cartel = { texto: config.cuentaAtras.texto, fecha: config.cuentaAtras.fecha, mostrar: true }

export function useCartel(): { cartel: Cartel; cargando: boolean } {
  const conf = useLista('configuracion')
  const valor = conf.lista.find((a) => a.clave === 'cartel')?.valor as Partial<Cartel> | undefined
  return { cartel: { ...cartelPorDefecto, ...valor }, cargando: conf.cargando }
}
