import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const clave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

// Sin claves, la app funciona en "modo de prueba" (todo se queda en este dispositivo).
// La clave publishable puede ir en la web; la secret / service_role NUNCA.
export const supabase = url && clave ? createClient(url, clave) : null
