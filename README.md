# Nuestro rincón

## Ponerla en marcha en Windows
1. Instala Node.js (versión LTS) desde https://nodejs.org
2. Clona este repositorio con GitKraken y abre la carpeta en VS Code.
3. En una terminal (Terminal > Nuevo terminal):

       npm install
       npm run dev

4. Abre la dirección que aparece (normalmente http://localhost:5173). Para parar: Ctrl + C.

Para traer cambios nuevos: **Pull** en GitKraken y `npm run dev`. Repite `npm install`
solo si han cambiado las librerías (`package.json`).

Si PowerShell dice que "la ejecución de scripts está deshabilitada", usa
`npm.cmd` en lugar de `npm`, o cambia el terminal de VS Code a "Command Prompt".

## Verla en el iPhone (en pruebas)
Con el ordenador y el iPhone en la misma wifi:

    npm run dev -- --host

Abre en Safari la dirección "Network" que aparece. Si Windows pregunta por el
firewall, permite el acceso en redes privadas.
Para instalarla de verdad habrá que publicarla (Vercel).

## Conectar Supabase (para compartir entre los dos móviles)
Hazlo con la cuenta que quieras usar solo para esto.

1. En https://supabase.com crea un proyecto nuevo (región de Europa, por ejemplo París).
2. **SQL Editor**: pega todo `supabase/esquema.sql` y pulsa Run. Después, en una consulta
   nueva, haz lo mismo con `supabase/fotos.sql` y luego con `supabase/cartas-y-records.sql`.
3. **Authentication > Sign In / Providers**: desactiva "Allow new users to sign up".
4. **Authentication > Users > Add user > Create new user**: crea tu usuario y el suyo,
   marcando "Auto Confirm User".
5. Abre `supabase/miembros.sql`, cambia los correos (el tuyo es el `autor`),
   pégalo en SQL Editor y pulsa Run. Deben salir dos filas.
6. Botón **Connect** (o Project Settings > API Keys): copia la *Project URL* y la
   *publishable key*. La *secret* / *service_role* no la copies nunca aquí.
7. Copia `.env.example` como `.env.local`, rellena los dos valores y reinicia `npm run dev`.

Al publicar en Vercel hay que poner esas dos variables en *Environment Variables*.
El plan gratuito pausa el proyecto tras una semana sin uso; se reactiva desde la web.

**Si ya tenías Supabase conectado**, cada vez que aparezca un archivo nuevo en
`supabase/` hay que ejecutarlo una vez en el SQL Editor (por ahora, `cartas-y-records.sql`).
`miembros.sql` no se vuelve a ejecutar.

## Dónde está cada cosa
- `src/config.ts`: nombre y cuenta atrás
- `src/index.css`: colores
- `src/pages/`: una pantalla por archivo
- `src/lib/local.ts` y `src/lib/remoto.ts`: dónde se guardan los datos
- `supabase/`: tablas y reglas de quién puede ver qué

## Estado
- Funciona: inicio con pase de fotos, galería, calendario, cartas "Ábreme cuando…", memory, regalos por niveles (libre, por fecha o con código)
  y ruleta editable.
- Con Supabase: login y datos compartidos entre los dos móviles.
- Pendiente: publicar, ajedrez, mapa, preguntas y chat.

Sin `.env.local` la app está en modo de prueba: todo se queda en el dispositivo y
no protege nada. Los regalos de prueba **no se pasan** a Supabase, así que escribe
los de verdad cuando ya esté conectada.
Mantén este repositorio **privado** y no metas en él fotos, regalos ni claves.
