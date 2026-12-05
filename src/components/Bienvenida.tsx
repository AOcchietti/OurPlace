import { IconFlower } from '@tabler/icons-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLista } from '../lib/datos'
import { festejarAlAbrir } from '../lib/festejo'
import { useSesion } from '../lib/sesion'
import { Recorrido } from './Recorrido'

// La primera vez que alguien entra, le toca la bienvenida antes que nada
export function Bienvenida({ children }: { children: ReactNode }) {
  const { rol } = useSesion()
  const perfiles = useLista('perfiles')
  const [terminado, setTerminado] = useState<string[]>([])
  const falta = !perfiles.cargando && !perfiles.error && !perfiles.lista.some((p) => p.rol === rol) && !terminado.includes(rol)

  useEffect(() => {
    if (!perfiles.cargando && !falta) festejarAlAbrir()
  }, [perfiles.cargando, falta])

  if (perfiles.cargando)
    return (
      <div className="flex min-h-dvh items-center justify-center text-rosa">
        <IconFlower size={44} stroke={1.3} className="latir" aria-label="Cargando" />
      </div>
    )
  if (falta)
    return (
      <Recorrido
        key={rol}
        rol={rol}
        alTerminar={() => {
          setTerminado((t) => [...t, rol])
          perfiles.hacer(async () => {})
        }}
      />
    )
  return <>{children}</>
}

// Para que él vea lo que le va a salir a ella, sin guardar nada
export function VistaPrevia() {
  const navigate = useNavigate()
  return <Recorrido rol="pareja" prueba alTerminar={() => navigate('/')} />
}
