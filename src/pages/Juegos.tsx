import { IconCheck, IconLock, IconPencil, IconTrash, IconX } from '@tabler/icons-react'
import { useState, type FormEvent } from 'react'
import { Fila } from '../components/Fila'
import { Pantalla } from '../components/Pantalla'
import { Ruleta } from '../components/Ruleta'
import { datos, useLista } from '../lib/datos'
import { boton, campo, tarjeta } from '../lib/estilos'

export function Juegos() {
  const { lista, cargando, error, hacer } = useLista('planes')
  const [nuevo, setNuevo] = useState('')
  const [editando, setEditando] = useState<{ id: string; texto: string } | null>(null)

  async function anadir(e: FormEvent) {
    e.preventDefault()
    if (nuevo.trim() && (await hacer(() => datos.crearPlan(nuevo.trim())))) setNuevo('')
  }

  async function guardarCambio(e: FormEvent) {
    e.preventDefault()
    if (!editando?.texto.trim()) return
    if (await hacer(() => datos.editarPlan(editando.id, editando.texto.trim()))) setEditando(null)
  }

  return (
    <Pantalla antetitulo="¿No sabemos qué hacer?" titulo="Ruleta de planes">
      {error && <p role="alert" className="text-sm text-rosa">{error}</p>}
      {/* La clave reinicia la ruleta si cambia la lista */}
      {!cargando && <Ruleta key={lista.map((p) => p.id + p.texto).join()} planes={lista} />}

      <h2 className="font-titulo text-lg">Nuestros planes</h2>
      <ul className={`${tarjeta} flex flex-col gap-1 empty:hidden`}>
        {lista.map((p) => (
          <li key={p.id} className="flex items-center gap-1">
            {editando?.id === p.id ? (
              <form onSubmit={guardarCambio} className="flex flex-1 items-center gap-1">
                <input className={campo} value={editando.texto} maxLength={40} autoFocus aria-label="Nuevo texto" onChange={(e) => setEditando({ id: p.id, texto: e.target.value })} />
                <button className="p-2 text-salvia" aria-label="Guardar"><IconCheck size={18} /></button>
                <button type="button" className="p-2 text-suave" aria-label="Cancelar" onClick={() => setEditando(null)}><IconX size={18} /></button>
              </form>
            ) : (
              <>
                <span className="min-w-0 flex-1 break-words">{p.texto}</span>
                <button className="p-2 text-suave" aria-label={`Editar ${p.texto}`} onClick={() => setEditando({ id: p.id, texto: p.texto })}><IconPencil size={18} /></button>
                <button className="p-2 text-suave" aria-label={`Borrar ${p.texto}`} onClick={() => confirm(`¿Borrar "${p.texto}"?`) && hacer(() => datos.borrarPlan(p.id))}><IconTrash size={18} /></button>
              </>
            )}
          </li>
        ))}
      </ul>
      <form onSubmit={anadir} className="flex gap-2">
        <input className={campo} value={nuevo} onChange={(e) => setNuevo(e.target.value)} maxLength={40} placeholder="Nuevo plan" aria-label="Nuevo plan" />
        <button className={boton}>Añadir</button>
      </form>

      <h2 className="mt-4 font-titulo text-lg">Juegos</h2>
      {['Memory con vuestras fotos', 'Ajedrez'].map((j) => (
        <Fila key={j} icono={<IconLock size={18} />} color="bg-rosa-claro text-rosa" titulo={j} detalle="Se abrirá más adelante" />
      ))}
    </Pantalla>
  )
}
