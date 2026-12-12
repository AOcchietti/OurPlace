import { IconCalendar, IconDeviceGamepad2, IconGift, IconHome, IconPhoto } from '@tabler/icons-react'
import { NavLink, useLocation } from 'react-router-dom'

const izquierda = [
  { ruta: '/regalos', nombre: 'Regalos', Icono: IconGift },
  { ruta: '/calendario', nombre: 'Calendario', Icono: IconCalendar },
]
const derecha = [
  { ruta: '/galeria', nombre: 'Galería', Icono: IconPhoto },
  { ruta: '/juegos', nombre: 'Juegos', Icono: IconDeviceGamepad2 },
]

function Seccion({ ruta, nombre, Icono }: (typeof izquierda)[number]) {
  return (
    <NavLink
      to={ruta}
      className={({ isActive }) => `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${isActive ? 'text-rosa' : 'text-suave'}`}
    >
      <Icono size={24} stroke={1.6} aria-hidden />
      {nombre}
    </NavLink>
  )
}

// Inicio va en el medio, más grande y sobresaliendo de la barra
export function Barra() {
  const { pathname } = useLocation()
  if (pathname === '/chat') return null // el chat ocupa toda la pantalla
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-borde bg-fondo pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-md items-end">
        {izquierda.map((s) => <Seccion key={s.ruta} {...s} />)}
        <NavLink to="/" end aria-label="Inicio" className="group flex flex-1 flex-col items-center gap-0.5 pb-2 text-[11px]">
          {({ isActive }) => (
            <>
              <span
                className={`-mt-6 flex size-14 items-center justify-center rounded-full border-4 border-fondo shadow-md transition-colors ${
                  isActive ? 'bg-rosa text-white' : 'bg-rosa-claro text-rosa'
                }`}
              >
                <IconHome size={26} stroke={1.8} aria-hidden />
              </span>
              <span className={isActive ? 'text-rosa' : 'text-suave'}>Inicio</span>
            </>
          )}
        </NavLink>
        {derecha.map((s) => <Seccion key={s.ruta} {...s} />)}
      </div>
    </nav>
  )
}
