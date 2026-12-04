import { IconChevronLeft, IconChevronRight, IconPlus, IconTrash } from '@tabler/icons-react'
import { useState, type FormEvent } from 'react'
import { Pantalla } from '../components/Pantalla'
import { datos, ordenarEventos, useLista } from '../lib/datos'
import { campo, tarjeta } from '../lib/estilos'
import { aFecha, aTexto, fechaLarga } from '../lib/fechas'

export function Calendario() {
  const { lista: sinOrden, error, hacer } = useLista('eventos')
  const eventos = ordenarEventos(sinOrden)
  const [guardando, setGuardando] = useState(false)
  const hoy = aTexto(new Date())
  const [elegido, setElegido] = useState(hoy)
  const [titulo, setTitulo] = useState('')
  const [hora, setHora] = useState('')
  const [aviso, setAviso] = useState('')

  const base = aFecha(elegido)
  const anio = base.getFullYear()
  const mes = base.getMonth()
  const huecos = (new Date(anio, mes, 1).getDay() + 6) % 7 // la semana empieza en lunes
  const dias = new Date(anio, mes + 1, 0).getDate()
  const nombreMes = base.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })
  const conEvento = new Set(eventos.map((e) => e.fecha))
  const delDia = eventos.filter((e) => e.fecha === elegido)
  const proximos = eventos.filter((e) => e.fecha >= hoy && e.fecha !== elegido).slice(0, 5)

  const cambiarMes = (paso: number) => setElegido(aTexto(new Date(anio, mes + paso, 1)))

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!titulo.trim()) return setAviso('Escribe qué vais a hacer.')
    setAviso('')
    setGuardando(true)
    const bien = await hacer(() => datos.crearEvento({ titulo: titulo.trim(), fecha: elegido, hora: hora || undefined }))
    setGuardando(false)
    if (!bien) return
    setTitulo('')
    setHora('')
  }

  const lista = (items: typeof eventos) =>
    items.map((ev) => (
      <div key={ev.id} className={`${tarjeta} flex items-center gap-3`}>
        <div className="min-w-0 flex-1">
          <p className="break-words">{ev.titulo}</p>
          <p className="text-sm text-suave">
            {fechaLarga(ev.fecha)}
            {ev.hora && `, ${ev.hora}`}
          </p>
        </div>
        <button
          onClick={() => confirm(`¿Borrar "${ev.titulo}"?`) && hacer(() => datos.borrarEvento(ev.id))}
          className="p-2 text-suave"
          aria-label={`Borrar ${ev.titulo}`}
        >
          <IconTrash size={18} />
        </button>
      </div>
    ))

  return (
    <Pantalla antetitulo="Nuestros planes" titulo="Calendario">
      <section className={tarjeta}>
        <div className="mb-2 flex items-center justify-between">
          <button onClick={() => cambiarMes(-1)} className="p-2" aria-label="Mes anterior">
            <IconChevronLeft size={20} />
          </button>
          <h2 className="font-titulo text-lg first-letter:uppercase">{nombreMes}</h2>
          <button onClick={() => cambiarMes(1)} className="p-2" aria-label="Mes siguiente">
            <IconChevronRight size={20} />
          </button>
        </div>
        <div className="grid grid-cols-7 justify-items-center gap-y-1 text-sm">
          {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => (
            <span key={d} className="text-xs text-suave">{d}</span>
          ))}
          {Array.from({ length: huecos }, (_, i) => <span key={`h${i}`} />)}
          {Array.from({ length: dias }, (_, i) => {
            const fecha = aTexto(new Date(anio, mes, i + 1))
            const estilo =
              fecha === elegido ? 'bg-rosa text-white'
              : conEvento.has(fecha) ? 'bg-rosa-claro'
              : fecha === hoy ? 'ring-1 ring-rosa ring-inset'
              : ''
            return (
              <button
                key={fecha}
                onClick={() => setElegido(fecha)}
                aria-label={`${fechaLarga(fecha)}${conEvento.has(fecha) ? ', con planes' : ''}`}
                aria-pressed={fecha === elegido}
                className={`size-9 rounded-full ${estilo}`}
              >
                {i + 1}
              </button>
            )
          })}
        </div>
      </section>

      <h2 className="font-titulo text-lg">{fechaLarga(elegido)}</h2>
      {delDia.length ? lista(delDia) : <p className="text-sm text-suave">No hay planes este día.</p>}

      <form onSubmit={enviar} className={`${tarjeta} flex flex-col gap-2`}>
        <input className={campo} value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Cena juntos" aria-label="Qué vais a hacer" maxLength={80} />
        <label className="flex items-center gap-2 text-sm text-suave">
          Hora (opcional)
          <input type="time" className={campo} value={hora} onChange={(e) => setHora(e.target.value)} />
        </label>
        {(aviso || error) && <p role="alert" className="text-sm text-rosa">{aviso || error}</p>}
        <button disabled={guardando} className="flex items-center justify-center gap-1 rounded-full bg-rosa py-2.5 text-white disabled:opacity-60">
          <IconPlus size={18} aria-hidden /> Añadir evento
        </button>
      </form>

      {proximos.length > 0 && (
        <>
          <h2 className="font-titulo text-lg">Próximos</h2>
          {lista(proximos)}
        </>
      )}
    </Pantalla>
  )
}
