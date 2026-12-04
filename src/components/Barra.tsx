import { IconCalendar, IconDeviceGamepad2, IconGift, IconHome, IconPhoto } from '@tabler/icons-react'
import { NavLink } from 'react-router-dom'

const secciones = [
  { ruta: '/', nombre: 'Inicio', Icono: IconHome },
  { ruta: '/regalos', nombre: 'Regalos', Icono: IconGift },
  { ruta: '/calendario', nombre: 'Calendario', Icono: IconCalendar },
  { ruta: '/galeria', nombre: 'Galería', Icono: IconPhoto },
  { ruta: '/juegos', nombre: 'Juegos', Icono: IconDeviceGamepad2 },
]

export function Barra() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-borde bg-fondo pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-md">
        {secciones.map(({ ruta, nombre, Icono }) => (
          <NavLink
            key={ruta}
            to={ruta}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${isActive ? 'text-rosa' : 'text-suave'}`
            }
          >
            <Icono size={24} stroke={1.6} aria-hidden />
            {nombre}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
