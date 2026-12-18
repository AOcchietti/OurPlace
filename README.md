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
   `registro.sql`, `planes-juegos-y-avisos.sql`, `juegos-y-pregunta-del-dia.sql`,
   `podio-memory-y-tutifruti.sql`, `albumes-ajustes-y-audios.sql`, `chat.sql`,
   `chat-fotos-y-audios.sql`, `v2-los-dos-crean.sql` y `v2-juegos-nuevos.sql`.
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

## Versión 2 (rama `v2`)
Las novedades se hacen en la rama `v2`; `main` es lo que usa ella. Vercel publica cada rama
aparte: `main` en el enlace de siempre y `v2` en un enlace de vista previa. **Las dos usan la
misma base de datos**, así que lo que pruebes en la vista previa lo ve ella también.

- **Los dos crean**: ella también puede preparar regalos y escribir cartas para vos. Regalos y
  Cartas tienen dos pestañas: *Para vos* y *Los que preparaste*. Lo de adentro de un regalo lo
  ve solo quien lo preparó hasta que el otro lo abre. El cartel del contador lo cambian los dos.
- **Juegos nuevos**: ¿Cuánto me conocés? (suma al podio), ¿Qué preferís? (10 dilemas: tranqui, de menos a
  más, morbosas u hot; no tiene ganador) y Ahorcado con una flor que se deshoja (también contra la compu).
  Las preguntas, dilemas y palabras están en `src/juegos/contenidos.ts`.
- **Cámara en el chat**: botón para sacar una foto en el momento (se esconde mientras escribís).
- **Novedades**: la primera vez, en el inicio sale un cartelito contando lo nuevo.

Para que funcione hay que correr una vez en el SQL Editor, en este orden,
`supabase/v2-los-dos-crean.sql` y `supabase/v2-juegos-nuevos.sql`. Se pueden correr ya: con la
versión 1 todo sigue andando igual, y lo que ya existe queda como preparado por vos. Cada uno
muestra `listo = true` al final.

## Limpieza automática
`supabase/limpieza-automatica.sql` (correlo una vez) programa una limpieza para todas las
noches: borra las notificaciones de más de una semana y las preguntas del día de más de una
semana que no respondieron los dos (las respondidas quedan en el historial).

## Antes de regalarla
Corré `supabase/dejar-listo-para-regalar.sql`: borra las cuentas de prueba, el chat, las
notificaciones, las partidas, el podio y las preguntas, y vuelve a cerrar regalos y cartas.
No toca regalos, cartas, planes, calendario ni galería: eso revisalo desde la app y borrá lo
que haya sido de prueba. Abajo te dice con qué mail se va a poder registrar ella.

## Probar con otro celular antes de dársela
Para probar todo con dos celulares sin usar la cuenta de ella, en `supabase/prueba/`:
1. En `1-preparar-prueba.sql` cambiá el mail de prueba (la línea con la flecha) y corrélo en el
   SQL Editor. Desde el otro celular, creá la cuenta con ese mail y probá todo lo que quieras.
2. Al terminar, corré `2-limpiar-prueba.sql`: borra la cuenta de prueba y todo lo que se hizo
   en la prueba, vuelve a cerrar los regalos y cartas que se hayan abierto, y deja el cartel y
   el mail de ella como estaban. Lo que ya tenías preparado no se toca.

## Pregunta del día
Sale una por día a una hora al azar entre las 10 y las 22 (hora de España) y arranca cuando
están las dos cuentas. La respuesta del otro se ve recién cuando respondés la tuya.
Para que la notificación llegue justo a esa hora, después de `juegos-y-pregunta-del-dia.sql`
ejecutá esto con tu *Project URL* entre las comillas:

    update privado.ajustes set valor = 'https://TU-PROYECTO.supabase.co' where clave = 'url_proyecto';

Las preguntas están en `src/lib/preguntas.json`. Para sumar más: agregalas **al final**,
ejecutá `npm run preguntas-sql` y volvé a correr `juegos-y-pregunta-del-dia.sql`.

## Notificaciones al celular
Los avisos aparecen en el buzón de la app (la campanita) igual. Para que además lleguen
como notificación al celular hace falta la función `supabase/functions/enviar-aviso`
publicada en Supabase con el nombre `enviar-aviso` y **sin** verificación de JWT
(*Enforce JWT verification* desactivado). Las claves de las notificaciones las crea sola
la primera vez: no hay que generar ni copiar nada. Corré también `supabase/arreglo-notificaciones.sql`:
en algunos proyectos la función no tiene permiso para leer qué celulares están anotados y sin
eso no sale ninguna notificación (la prueba de Ajustes lo avisa).

Después, en cada celular: abrí la app **desde el ícono de la pantalla de inicio**, entrá a la
campanita y tocá *Activar notificaciones*. En iPhone solo aparece con la app agregada a la
pantalla de inicio.

Para comprobar que llegan: *Ajustes → Notificaciones → Mandarme una de prueba*. Llega a los
10 segundos (salí de la app o bloqueá el celular) y abajo dice qué respondió Apple o Google.
Si algún celular quedó suscripto con otra clave, la app lo arregla sola al abrirse; si no,
*Volver a activar*.

Cada vez que cambia `supabase/functions/enviar-aviso/index.ts` hay que actualizarla en
Supabase: *Edge Functions → enviar-aviso → Code*, pegar el archivo entero y *Deploy*.

Al publicar en Vercel hay que cargar las variables del `.env.local` en *Environment Variables*.
El plan gratis pausa el proyecto después de una semana sin uso; se reactiva desde la web.

## Dónde está cada cosa
- `src/config.ts`: nombre de la app, apodo de la bienvenida, fecha desde la que están
  juntos, cuenta regresiva y temporada de los festejos (navidad o normal)
- `src/index.css`: colores y animaciones
- `src/pages/`: una pantalla por archivo
- `src/components/Recorrido.tsx`: la bienvenida de la primera vez
- `src/lib/festejo.ts`: corazones, nieve, adornos, globos y confeti
- `src/juegos/`: todos los juegos (`Mesa.tsx` es lo común: a distancia, en un celu, contra la
  compu, rendirse y anular; `motor.ts` es la compu del ajedrez)
- `src/lib/podio.ts` y `src/pages/Estadisticas.tsx`: el podio y las estadísticas
- `src/components/FondoFotos.tsx`: el fondo de fotos (collage o una foto), en todas las secciones menos adentro de los juegos y la galería
- `src/lib/sonidos.ts`: todos los sonidos (se generan en el momento, no hay archivos)
- `src/juegos/validar.ts`: la corrección automática del tutifruti (busca en Wikidata)
- `src/pages/Ajustes.tsx`, `src/components/MenuLateral.tsx`, `src/pages/Perfil.tsx`: menú, ajustes y perfiles
- `public/stockfish/`: el motor de ajedrez Stockfish (licencia GPL-3, ver `LICENCIA-GPL3.txt`)
- `src/lib/preguntas.json`: las preguntas del día
- `supabase/functions/enviar-aviso/`: la función que manda las notificaciones
- `src/lib/local.ts` y `src/lib/remoto.ts`: dónde se guardan los datos
- `supabase/`: tablas y reglas de quién puede ver qué

## Estado
- Funciona: bienvenida interactiva con carnet, festejos navideños, contador de tiempo
  juntos con cartel editable, pregunta del día, fondo de fotos, galería con álbumes,
  calendario con estrellas, comentarios y fotos de cada plan, cartas "Abrime cuando…" con
  audios, regalos por niveles, ruleta, buzón de avisos, sonidos, menú lateral con perfil
  editable y ajustes, y chat privado con fotos (quedan en la galería, también sacadas en el
  momento), audios y notificaciones. Desde la versión 2 los dos preparan regalos y cartas.
- Juegos (con podio y estadísticas): tutifruti, memory (contra reloj a distancia o con
  marcadores en un celu), 4 en raya, hundir la flota, ajedrez (con reloj y contra la compu),
  ahorcado y ¿Cuánto me conocés?. Y ¿Qué preferís?, que se juega sin ganador.
  Las partidas en un mismo celular también suman al podio; las anuladas y las de la compu no.
- Con Supabase: registro (máximo dos cuentas), login, datos compartidos y avisos
  automáticos. Las notificaciones al celular necesitan los pasos de arriba.
- Pendiente: editar el perfil, mapa y chat.

Sin `.env.local` la app está en modo de prueba: todo queda en el dispositivo y no protege
nada. Lo que cargues en modo de prueba **no pasa** a Supabase.
Mantené este repositorio **privado** y no subas fotos, regalos ni claves.
