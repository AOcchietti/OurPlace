# Nuestro rincón

## Ponerla en marcha en Windows
1. Instalá Node.js (versión LTS) desde https://nodejs.org
2. Cloná este repositorio con GitKraken y abrí la carpeta en VS Code.
3. En una terminal (Terminal > Nuevo terminal):

       npm install
       npm run dev

4. Abrí la dirección que aparece (normalmente http://localhost:5173). Para frenarla: Ctrl + C.

Para traer cambios nuevos: **Pull** en GitKraken y `npm run dev`. Repetí `npm install`
solo si cambiaron las librerías (`package.json`).

Si PowerShell dice que "la ejecución de scripts está deshabilitada", usá `npm.cmd`
en lugar de `npm`, o cambiá la terminal de VS Code a "Command Prompt".

## Verla en el celular (en pruebas)
Con la compu y el celular en el mismo wifi:

    npm run dev -- --host

Abrí en el navegador del celular la dirección "Network" que aparece. Si Windows pregunta
por el firewall, permití el acceso en redes privadas.
Para instalarla de verdad hay que publicarla (Vercel).

## Conectar Supabase (para compartir entre los dos celulares)
1. En https://supabase.com creá un proyecto nuevo (región de Europa, por ejemplo París).
2. **SQL Editor**: pegá y ejecutá (Run), de a uno y en este orden, los archivos de la
   carpeta `supabase/`: `esquema.sql`, `fotos.sql`, `cartas-y-records.sql`, `perfiles.sql`,
   `registro.sql` y `planes-juegos-y-avisos.sql`.
3. Opcional, pero recomendado: para que solo ella pueda crear la segunda cuenta, ejecutá
   esto con su mail entre las comillas:

       update privado.ajustes set valor = 'su-mail@ejemplo.com' where clave = 'mail_de_ella';

4. **Authentication > Sign In / Providers**: activá "Allow new users to sign up" y, en
   **Email**, desactivá "Confirm email".
5. Botón **Connect** (o Project Settings > API Keys): copiá la *Project URL* y la
   *publishable key*. La *secret* / *service_role* no la copies nunca acá.
6. Copiá `.env.example` como `.env.local`, completá los dos valores y reiniciá `npm run dev`.
7. Abrí la app y tocá **Creá tu cuenta**: la primera cuenta que se crea es la tuya y la
   segunda, la de ella. Una tercera ya no se puede crear.

**Si ya tenías Supabase conectado**, cada vez que aparece un archivo nuevo en `supabase/`
hay que ejecutarlo en el SQL Editor. Todos menos `esquema.sql` y `fotos.sql` se pueden
volver a ejecutar sin problema si no te acordás si ya lo hiciste.

## Notificaciones al celular (opcional)
Los avisos aparecen en el buzón de la app (la campanita) aunque no hagas esto. Para que
además lleguen como notificación al celular:

1. En la terminal, dentro del proyecto: `npm run claves-push`. Te muestra tres valores.
2. Poné `VITE_VAPID_PUBLIC_KEY` en tu `.env.local` y en Vercel (*Environment Variables*).
   En Vercel, después hay que volver a publicar (*Redeploy*).
3. Supabase > **Edge Functions** > *Deploy a new function* > *Via Editor*. Nombre:
   `enviar-aviso`. Borrá el código de ejemplo, pegá todo
   `supabase/functions/enviar-aviso/index.ts` y tocá *Deploy function*.
4. En esa función, en su configuración, desactivá *Enforce JWT verification* (o "Verify JWT").
5. Supabase > **Edge Functions** > **Secrets**: agregá `VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY`
   con los valores del paso 1. La privada no la compartas ni la subas a GitHub.
6. En cada celular: abrí la app **desde el ícono de la pantalla de inicio**, entrá a la
   campanita y tocá *Activar notificaciones*. En iPhone solo aparece si la app está
   agregada a la pantalla de inicio.

Al publicar en Vercel hay que cargar esas dos variables en *Environment Variables*.
El plan gratis pausa el proyecto después de una semana sin uso; se reactiva desde la web.

## Dónde está cada cosa
- `src/config.ts`: nombre de la app, apodo de la bienvenida, fecha desde la que están
  juntos, cuenta regresiva y temporada de los festejos (navidad o normal)
- `src/index.css`: colores y animaciones
- `src/pages/`: una pantalla por archivo
- `src/components/Recorrido.tsx`: la bienvenida de la primera vez
- `src/lib/festejo.ts`: corazones, nieve, adornos, globos y confeti
- `src/juegos/`: 4 en raya, hundir la flota y ajedrez
- `supabase/functions/enviar-aviso/`: la función que manda las notificaciones
- `src/lib/local.ts` y `src/lib/remoto.ts`: dónde se guardan los datos
- `supabase/`: tablas y reglas de quién puede ver qué

## Estado
- Funciona: bienvenida interactiva con carnet, festejos navideños, contador de tiempo
  juntos, galería, calendario con estrellas, comentarios y fotos de cada plan, cartas
  "Abrime cuando…", regalos por niveles, ruleta, memory, 4 en raya, hundir la flota,
  ajedrez y buzón de avisos.
- Con Supabase: registro (máximo dos cuentas), login, datos compartidos y avisos
  automáticos. Las notificaciones al celular necesitan los pasos de arriba.
- Pendiente: editar el perfil, mapa, preguntas y chat.

Sin `.env.local` la app está en modo de prueba: todo queda en el dispositivo y no protege
nada. Lo que cargues en modo de prueba **no pasa** a Supabase.
Mantené este repositorio **privado** y no subas fotos, regalos ni claves.
