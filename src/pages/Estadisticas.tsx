import { Pantalla } from '../components/Pantalla'
import { Podio } from '../components/Podio'
import { useLista } from '../lib/datos'
import { tarjeta } from '../lib/estilos'
import { contar, cuentaEnPodio, JUEGOS, lider, type Cuenta } from '../lib/podio'
import type { Rol } from '../lib/tipos'
import { usePerfiles } from '../lib/perfiles'

// Frase según cómo viene la cosa
function frase(c: Cuenta, nombre: (r: Rol) => string) {
  const dif = Math.abs(c.autor - c.pareja)
  const l = lider(c)
  if (!c.autor && !c.pareja) return c.empate ? 'Solo empates. Esto es amor verdadero.' : 'Todavía no hay partidas terminadas.'
  if (l === 'empate') return 'Más parejos imposible. Hace falta un desempate.'
  const otro: Rol = l === 'autor' ? 'pareja' : 'autor'
  if (dif >= 10) return `${nombre(l)} está imparable. ${nombre(otro)}, hay que entrenar 😅`
  if (dif >= 4) return `${nombre(l)} viene sacando ventaja. ${nombre(otro)}, ¿revancha?`
  return `Va ganando ${nombre(l)}, pero por poquito.`
}

export function Estadisticas() {
  const podio = useLista('podio')
  const perfiles = usePerfiles()
  const nombre = (r: Rol) => perfiles.lista.find((p) => p.rol === r)?.nombre ?? (r === 'autor' ? 'Jugador 1' : 'Jugador 2')
  const { total, porJuego, partidas, racha } = contar(podio.lista)
  const juntos = podio.lista.filter((g) => g.juntos && cuentaEnPodio(g)).length

  return (
    <Pantalla volver={{ a: '/juegos', texto: 'Juegos' }} antetitulo="Quién manda acá" titulo="El podio">
      {podio.error && <p role="alert" className="text-sm text-rosa">{podio.error}</p>}
      <div className={`${tarjeta} flex flex-col gap-3`}>
        {!podio.cargando && <Podio cuenta={total} perfiles={perfiles.lista} alto={150} />}
        <p className="text-center font-titulo text-lg">{frase(total, nombre)}</p>
        {partidas > 0 && (
          <p className="text-center text-sm text-suave">
            {partidas} {partidas === 1 ? 'partida' : 'partidas'} ({partidas - juntos} a distancia, {juntos} en un mismo celu)
            {total.empate ? ` · ${total.empate} ${total.empate === 1 ? 'empate' : 'empates'}` : ''}
          </p>
        )}
        {racha && racha.cuantas >= 2 && (
          <p className="pop text-center text-sm text-rosa">🔥 {nombre(racha.quien)} viene de ganar {racha.cuantas} seguidas</p>
        )}
      </div>

      {JUEGOS.map(({ juego, nombre: nombreJuego, titulo }) => {
        const c = porJuego[juego]
        const jugadas = c.autor + c.pareja + c.empate
        const l = lider(c)
        return (
          <div key={juego} className={`${tarjeta} flex flex-col gap-2`}>
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-titulo text-lg">{nombreJuego}</p>
              <p className="text-xs text-suave">{jugadas ? `${jugadas} ${jugadas === 1 ? 'partida' : 'partidas'}` : 'Sin partidas'}</p>
            </div>
            {jugadas > 0 && (
              <>
                <div className="flex h-3 overflow-hidden rounded-full bg-borde" aria-hidden>
                  <span className="bg-rosa" style={{ width: `${(c.autor / jugadas) * 100}%` }} />
                  <span className="bg-dorado/60" style={{ width: `${(c.empate / jugadas) * 100}%` }} />
                  <span className="bg-salvia" style={{ width: `${(c.pareja / jugadas) * 100}%` }} />
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-rosa">{nombre('autor')}: {c.autor} {c.autor === 1 ? 'ganada' : 'ganadas'}</span>
                  <span className="text-salvia">{nombre('pareja')}: {c.pareja} {c.pareja === 1 ? 'ganada' : 'ganadas'}</span>
                </div>
                <p className="text-sm text-suave">
                  {l === 'empate' ? '🤝 Empatados' : `👑 ${titulo}: ${nombre(l)}`}
                  {c.empate ? ` · ${c.empate} ${c.empate === 1 ? 'empate' : 'empates'}` : ''}
                </p>
              </>
            )}
          </div>
        )
      })}
      <p className="text-center text-xs text-suave">Cuentan las partidas entre ustedes dos. Las de la compu y las anuladas no suman.</p>
    </Pantalla>
  )
}
