import { IconCalendar, IconGift, IconMail } from '@tabler/icons-react'
import { Link } from 'react-router-dom'
import { Fila } from '../components/Fila'
import { Pantalla } from '../components/Pantalla'
import { PaseFotos } from '../components/PaseFotos'
import { config } from '../config'
import { ordenarEventos, useLista } from '../lib/datos'
import { aTexto, diasHasta, fechaLarga } from '../lib/fechas'
import { useSesion } from '../lib/sesion'
import { supabase } from '../lib/supabase'

function saludo() {
  const h = new Date().getHours()
  if (h >= 6 && h < 13) return 'Buenos días'
  if (h >= 13 && h < 21) return 'Buenas tardes'
  return 'Buenas noches'
}

export function Inicio() {
  const { rol, salir } = useSesion()
  const eventos = useLista('eventos')
  const regalos = useLista('regalos')
  const cartas = useLista('cartas')
  const cartasCerradas = cartas.lista.filter((c) => !c.abiertaEn).length
  const proximo = ordenarEventos(eventos.lista).find((e) => e.fecha >= aTexto(new Date()))
  const cerrados = regalos.lista.filter((r) => !r.abierto).length
  const { fecha, texto } = config.cuentaAtras
  const dias = diasHasta(fecha)
  const error = eventos.error || regalos.error || cartas.error

  const textoRegalos =
    cerrados === 0 ? 'Descubre los niveles'
    : rol === 'autor' ? `${cerrados} sin abrir`
    : cerrados === 1 ? 'Tienes 1 regalo por abrir' : `Tienes ${cerrados} regalos por abrir`

  const textoCartas =
    rol === 'autor'
      ? cartas.lista.length ? `${cartas.lista.length} escritas, ${cartasCerradas} sin abrir` : 'Escribe la primera'
      : cartasCerradas ? (cartasCerradas === 1 ? '1 carta esperando' : `${cartasCerradas} cartas esperando`)
      : cartas.lista.length ? 'Todas abiertas' : 'Todavía no hay cartas'

  return (
    <Pantalla antetitulo={saludo()} titulo={config.nombreApp}>
      {!supabase && <p className="text-xs text-suave">Modo de prueba: se guarda solo en este dispositivo.</p>}
      {error && <p role="alert" className="text-sm text-rosa">{error}</p>}
      {dias >= 0 && (
        <div className="rounded-2xl bg-rosa-claro p-5 text-center">
          {dias === 0 ? (
            <p className="font-titulo text-3xl">¡Feliz {texto}!</p>
          ) : (
            <>
              <p className="font-titulo text-5xl">{dias}</p>
              <p className="text-sm">{dias === 1 ? 'día' : 'días'} para {texto}</p>
            </>
          )}
        </div>
      )}
      <Link to="/regalos">
        <Fila icono={<IconGift size={20} />} color="bg-rosa-claro text-rosa" titulo="Regalos" detalle={textoRegalos} />
      </Link>
      <Link to="/calendario">
        <Fila
          icono={<IconCalendar size={20} />}
          color="bg-salvia-claro text-salvia"
          titulo={proximo?.titulo ?? 'Sin planes todavía'}
          detalle={proximo ? `${fechaLarga(proximo.fecha)}${proximo.hora ? `, ${proximo.hora}` : ''}` : 'Añade el primero'}
        />
      </Link>
      <Link to="/cartas">
        <Fila icono={<IconMail size={20} />} color="bg-salvia-claro text-salvia" titulo="Ábreme cuando…" detalle={cartas.cargando ? '' : textoCartas} />
      </Link>
      <PaseFotos />
      {salir && <button onClick={salir} className="mt-4 text-sm text-suave underline">Cerrar sesión</button>}
    </Pantalla>
  )
}
