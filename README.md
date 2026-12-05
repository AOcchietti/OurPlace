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
2. **SQL Editor**: pegá y ejecutá (Run), de a uno y en este orden:
   `supabase/esquema.sql`, `supabase/fotos.sql`, `supabase/cartas-y-records.sql`
   y `supabase/perfiles.sql`.
3. **Authentication > Sign In / Providers**: desactivá "Allow new users to sign up".
4. **Authentication > Users > Add user > Create new user**: creá tu usuario y el de ella,
   marcando "Auto Confirm User".
5. Pegá `supabase/miembros.sql` en el SQL Editor, cambiá ahí los mails (el tuyo es el
   `autor`) y ejecutalo. Tienen que salir dos filas. No guardes los mails en el archivo.
6. Botón **Connect** (o Project Settings > API Keys): copiá la *Project URL* y la
   *publishable key*. La *secret* / *service_role* no la copies nunca acá.
7. Copiá `.env.example` como `.env.local`, completá los dos valores y reiniciá `npm run dev`.

**Si ya tenías Supabase conectado**, cada vez que aparece un archivo nuevo en `supabase/`
hay que ejecutarlo en el SQL Editor. `cartas-y-records.sql` y `perfiles.sql` se pueden
ejecutar de nuevo sin problema si no te acordás si ya lo hiciste.
`miembros.sql` no se vuelve a ejecutar.

Al publicar en Vercel hay que cargar esas dos variables en *Environment Variables*.
El plan gratis pausa el proyecto después de una semana sin uso; se reactiva desde la web.

## Dónde está cada cosa
- `src/config.ts`: nombre de la app y cuenta regresiva
- `src/index.css`: colores y animaciones
- `src/pages/`: una pantalla por archivo
- `src/components/Recorrido.tsx`: la bienvenida de la primera vez
- `src/lib/festejo.ts`: corazones, globos y confeti
- `src/lib/local.ts` y `src/lib/remoto.ts`: dónde se guardan los datos
- `supabase/`: tablas y reglas de quién puede ver qué

## Estado
- Funciona: bienvenida interactiva con carnet, festejos al abrir la app, inicio con pase
  de fotos, galería, calendario, cartas "Abrime cuando…", memory, regalos por niveles
  (libre, por fecha o con código) y ruleta editable.
- Con Supabase: login y datos compartidos entre los dos celulares.
- Pendiente: publicar, editar el perfil, ajedrez, mapa, preguntas y chat.

Sin `.env.local` la app está en modo de prueba: todo queda en el dispositivo y no protege
nada. Lo que cargues en modo de prueba **no pasa** a Supabase.
Mantené este repositorio **privado** y no subas fotos, regalos ni claves.
