import { botonSuave } from '../lib/estilos'
import { useSesion } from '../lib/sesion'

// Solo aparece en modo de prueba, para ver la app como la verá ella
export function CambiarRol() {
  const { rol, cambiarRol } = useSesion()
  if (!cambiarRol) return null
  return (
    <div className="flex gap-2" role="group" aria-label="Probar como">
      {(['autor', 'pareja'] as const).map((r) => (
        <button key={r} onClick={() => cambiarRol(r)} aria-pressed={rol === r} className={rol === r ? `${botonSuave} border-rosa text-rosa` : botonSuave}>
          {r === 'autor' ? 'Preparar (yo)' : 'Ver como ella'}
        </button>
      ))}
    </div>
  )
}
