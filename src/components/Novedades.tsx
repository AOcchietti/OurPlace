import { IconSparkles, IconX } from '@tabler/icons-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { boton, botonSuave, tarjeta } from '../lib/estilos'
import type { Rol } from '../lib/tipos'

// Cartelito de novedades en el inicio: sale una sola vez por versión y por celular
const VERSION = 'v2'
const CLAVE = 'rincon.novedades'

function yaLaVio() {
  try {
    return localStorage.getItem(CLAVE) === VERSION
  } catch {
    return false
  }
}

export function Novedades({ rol, nombreSuyo }: { rol: Rol; nombreSuyo: string }) {
  const [oculta, setOculta] = useState(yaLaVio)
  if (oculta) return null

  const cerrar = () => {
    try {
      localStorage.setItem(CLAVE, VERSION)
    } catch {
      // sin almacenamiento: vuelve a salir la próxima vez, no pasa nada
    }
    setOculta(true)
  }
  const ella = rol === 'pareja'

  return (
    <section aria-labelledby="novedades" className={`${tarjeta} aparecer-rapido relative flex flex-col gap-2`}>
      <button type="button" onClick={cerrar} className="absolute top-2 right-2 p-2 text-suave" aria-label="Cerrar las novedades">
        <IconX size={18} />
      </button>
      <p className="flex items-center gap-1.5 text-xs tracking-wide text-rosa uppercase"><IconSparkles size={15} aria-hidden /> Versión 2</p>
      <h2 id="novedades" className="pr-8 font-titulo text-lg leading-tight">
        {ella ? '¡Te ascendieron a desarrolladora! 👩‍💻' : 'Novedades en el rincón'}
      </h2>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-suave">
        <li>
          {ella
            ? `Ahora vos también podés prepararle regalos y escribirle cartas a ${nombreSuyo}. Sin código fuente, sin café, sin bugs.`
            : `${nombreSuyo} ahora también te puede preparar regalos y escribir cartas: te aparecen en «Para vos».`}
        </li>
        <li>
          Tres juegos nuevos: <b className="font-normal text-tinta">¿Cuánto me conocés?</b>, <b className="font-normal text-tinta">¿Qué preferís?</b> (con
          dilemas desde normales hasta muy MUY locos) y <b className="font-normal text-tinta">Ahorcado</b>.
        </li>
        <li>En el chat ya se puede sacar una foto en el momento.</li>
        <li>El cartel del contador lo pueden cambiar los dos, desde Ajustes.</li>
      </ul>
      <div className="mt-1 flex gap-2">
        <Link to={ella ? '/regalos?preparar=1' : '/regalos'} onClick={cerrar} className={`${boton} flex-1 text-center`}>
          {ella ? 'Preparar un regalo' : 'Ver regalos'}
        </Link>
        <Link to="/juegos" onClick={cerrar} className={`${botonSuave} flex items-center`}>Juegos nuevos</Link>
      </div>
    </section>
  )
}
