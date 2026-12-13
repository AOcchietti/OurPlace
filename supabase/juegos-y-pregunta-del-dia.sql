-- Pregunta del día, hundir la flota nueva, ajedrez con reloj y memory con niveles.
-- Pegalo en Supabase > SQL Editor y tocá Run DESPUÉS de planes-juegos-y-avisos.sql.
-- Se puede ejecutar más de una vez sin problema (si Supabase avisa que hay operaciones
-- "destructivas", es por el cambio de los récords del memory: confirmá tranquilo).

-- ============ Memory con niveles ============
-- "memory" sigue siendo el nivel fácil, así no se pierden los récords que ya había
alter table public.records drop constraint if exists records_juego_check;
alter table public.records add constraint records_juego_check
  check (juego in ('memory', 'memory-medio', 'memory-dificil', 'memory-experto'));

create or replace function privado.aviso_record() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_mejor int;
  v_nivel text := case new.juego when 'memory-medio' then 'medio' when 'memory-dificil' then 'difícil'
    when 'memory-experto' then 'experto' else 'fácil' end;
begin
  select min(valor) into v_mejor from public.records where juego = new.juego and rol = privado.otro_rol();
  if v_mejor is not null and new.valor < v_mejor then
    perform privado.avisar(privado.otro_rol(), 'record', '🧠 Récord superado',
      format('Te ganó en el memory (nivel %s): %s movimientos. Esto no se queda así.', v_nivel, new.valor), '/juegos/memory');
  end if;
  return null;
end $$;

-- ============ Juegos: avisos de fin por tiempo ============
create or replace function privado.aviso_partida() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_juego text := privado.nombre_juego(new.juego);
  v_ruta text := '/juegos/' || new.juego;
begin
  if tg_op = 'INSERT' then
    perform privado.avisar(privado.otro_rol(), 'juego', '🎮 ¡Te desafiaron!',
      privado.al_azar(array[format('Te retó a %s. ¿Aceptás o tenés miedo?', v_juego), format('Partida nueva de %s. Calentá los dedos.', v_juego)]),
      v_ruta, 'turno:' || new.id);
  elsif old.ganador is null and new.ganador is not null then
    delete from public.avisos where clave = 'turno:' || new.id and leido_en is null;
    if new.ganador = 'empate' then
      perform privado.avisar(privado.otro_rol(), 'juego', '🤝 Empate', format('Empataron al %s. Hay que desempatar.', v_juego), v_ruta);
    elsif new.estado ->> 'fin' = 'tiempo' then
      if new.ganador = privado.mi_rol() then
        perform privado.avisar(privado.otro_rol(), 'juego', '⏰ Se te acabó el tiempo',
          format('Perdiste por tiempo al %s. La próxima, menos pensar y más mover.', v_juego), v_ruta);
      else
        perform privado.avisar(privado.otro_rol(), 'juego', '🏆 ¡Ganaste por tiempo!',
          format('Se le acabó el reloj al %s. Victoria para vos.', v_juego), v_ruta);
      end if;
    elsif new.ganador = privado.mi_rol() then
      perform privado.avisar(privado.otro_rol(), 'juego', '🏆 Perdiste… por ahora',
        privado.al_azar(array[format('Te ganó al %s. ¿Revancha?', v_juego), format('Ganó al %s y lo va a recordar por semanas. ¿Revancha?', v_juego)]),
        v_ruta);
    else
      perform privado.avisar(privado.otro_rol(), 'juego', '🏆 ¡Ganaste!', format('Se rindió al %s. Victoria para vos.', v_juego), v_ruta);
    end if;
  elsif new.ganador is null and new.turno is distinct from old.turno and new.turno = privado.otro_rol() then
    perform privado.avisar(new.turno, 'juego', '🎲 Te toca',
      privado.al_azar(array[format('Te toca mover en %s. Sin apuro… bueno, un poco.', v_juego), format('Es tu turno en %s. La partida te extraña.', v_juego)]),
      v_ruta, 'turno:' || new.id);
  end if;
  return null;
end $$;

-- ============ Hundir la flota: cada uno acomoda sus barcos y toca "Listo" ============
-- Se guarda acá adentro (y no desde la app) para que si tocan "Listo" a la vez no se pise ninguna flota.
create or replace function public.flota_lista(p_id uuid, p_barcos jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_rol text := privado.mi_rol();
  v_otro text := privado.otro_rol();
  v_partida public.partidas;
  v_estado jsonb;
  v_empieza text;
begin
  if v_rol is null then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if jsonb_typeof(p_barcos) is distinct from 'array' or jsonb_array_length(p_barcos) > 10 then
    raise exception 'Flota inválida';
  end if;
  select * into v_partida from public.partidas where id = p_id and juego = 'flota' for update;
  if not found or v_partida.ganador is not null then
    raise exception 'Esa partida ya terminó';
  end if;
  if jsonb_typeof(v_partida.estado -> 'flotas' -> v_rol) = 'array' then
    return; -- ya estaba lista
  end if;
  v_estado := jsonb_set(v_partida.estado, array['flotas', v_rol], p_barcos);
  if jsonb_typeof(v_estado -> 'flotas' -> v_otro) = 'array' then
    -- Están las dos: arranca uno al azar
    v_empieza := privado.al_azar(array['autor', 'pareja']);
    update public.partidas set estado = jsonb_set(v_estado, '{fase}', '"jugando"'), turno = v_empieza where id = p_id;
    perform privado.avisar(v_otro, 'juego', '⚓ ¡A la guerra!',
      case when v_empieza = v_otro then 'Las dos flotas están listas y arrancás vos. ¡Fuego!'
           else 'Las dos flotas están listas. Dispara primero tu rival: cruzá los dedos.' end,
      '/juegos/flota', 'turno:' || p_id);
  else
    update public.partidas set estado = v_estado where id = p_id;
    perform privado.avisar(v_otro, 'juego', '⚓ Flota lista',
      'Ya acomodó sus barcos y te está esperando. Te toca acomodar los tuyos.', '/juegos/flota', 'turno:' || p_id);
  end if;
end $$;
revoke execute on function public.flota_lista(uuid, jsonb) from public, anon;
grant execute on function public.flota_lista(uuid, jsonb) to authenticated;

-- ============ Pregunta del día ============
insert into privado.ajustes (clave, valor) values ('zona_horaria', 'Europe/Madrid') on conflict (clave) do nothing;
-- La URL del proyecto (Project URL) hace falta para mandar la notificación a la hora de la pregunta:
--   update privado.ajustes set valor = 'https://TU-PROYECTO.supabase.co' where clave = 'url_proyecto';
insert into privado.ajustes (clave, valor) values ('url_proyecto', '') on conflict (clave) do nothing;

create table if not exists public.preguntas (
  id int primary key,
  tema text not null,
  texto text not null
);
alter table public.preguntas enable row level security;
revoke all on public.preguntas from anon, authenticated; -- se leen solo con las funciones de abajo

-- Qué pregunta toca cada día y a qué hora aparece (al azar entre las 10 y las 22)
create table if not exists public.preguntas_del_dia (
  fecha date primary key,
  pregunta_id int not null references public.preguntas (id),
  hora timestamptz not null,
  avisada boolean not null default false,
  respondieron text[] not null default '{}'
);
alter table public.preguntas_del_dia enable row level security;
revoke all on public.preguntas_del_dia from anon, authenticated;
grant select on public.preguntas_del_dia to authenticated;
drop policy if exists "las que ya salieron" on public.preguntas_del_dia;
create policy "las que ya salieron" on public.preguntas_del_dia for select to authenticated
  using (privado.es_miembro() and hora <= now());

-- Las respuestas no se leen directo: la del otro solo se ve si ya respondiste la tuya
create table if not exists public.respuestas (
  fecha date not null references public.preguntas_del_dia (fecha) on delete cascade,
  rol text not null check (rol in ('autor', 'pareja')),
  texto text not null check (char_length(texto) between 1 and 2000),
  creado_en timestamptz not null default now(),
  primary key (fecha, rol)
);
alter table public.respuestas enable row level security;
revoke all on public.respuestas from anon, authenticated;

-- ---------- El catálogo de preguntas ----------
-- PREGUNTAS: esta parte se arma sola desde src/lib/preguntas.json con "npm run preguntas-sql"
insert into public.preguntas (id, tema, texto) values
  (1, 'nosotros', '¿Qué fue lo primero que te gustó de mí?'),
  (2, 'nosotros', '¿En qué momento te diste cuenta de que esto iba en serio?'),
  (3, 'nosotros', '¿Qué hago que te hace sentir querido o querida, aunque yo ni me dé cuenta?'),
  (4, 'nosotros', '¿Qué es lo que más te gusta de cómo somos cuando estamos solos?'),
  (5, 'nosotros', '¿Qué te gustaría que hiciéramos más seguido?'),
  (6, 'nosotros', '¿Qué te gustaría que hiciéramos menos?'),
  (7, 'nosotros', 'Cuando estás mal, ¿cómo te gusta que te cuide?'),
  (8, 'nosotros', '¿Qué es algo que te cuesta pedirme?'),
  (9, 'nosotros', '¿En qué sentís que nos complementamos mejor?'),
  (10, 'nosotros', '¿En qué nos parecemos demasiado, para bien o para mal?'),
  (11, 'nosotros', '¿Qué cosa chiquita del día a día conmigo te encanta?'),
  (12, 'nosotros', 'Si tuvieras que describir lo nuestro en tres palabras, ¿cuáles serían?'),
  (13, 'nosotros', '¿Qué es lo que más admirás de mí?'),
  (14, 'nosotros', '¿Qué costumbre mía te saca un poco de quicio (con cariño)?'),
  (15, 'nosotros', '¿Sentís que te escucho de verdad cuando me contás algo? ¿Cuándo no?'),
  (16, 'nosotros', '¿Cómo te das cuenta de que algo me pasa aunque no diga nada?'),
  (17, 'nosotros', '¿Qué es lo más lindo que hice por vos hasta ahora?'),
  (18, 'nosotros', '¿Qué hacemos juntos que no cambiarías por nada?'),
  (19, 'nosotros', '¿Qué tradición nuestra te gustaría inventar?'),
  (20, 'nosotros', 'Palabras, tiempo juntos, regalos, abrazos o que te ayuden: ¿cuál es tu forma de sentirte querido o querida? ¿Y cuál creés que es la mía?'),
  (21, 'nosotros', '¿Qué hago cuando discutimos que te ayuda a calmarte? ¿Y qué hago que lo empeora?'),
  (22, 'nosotros', '¿Qué te gustaría que yo supiera de vos sin que tengas que explicarlo?'),
  (23, 'nosotros', '¿Quién de los dos cede más en las discusiones? ¿Te parece justo?'),
  (24, 'nosotros', '¿Qué es algo que aprendiste de mí?'),
  (25, 'nosotros', '¿Qué te hace sentir que somos un equipo?'),
  (26, 'sentir', '¿Qué cosas te generan inseguridad en lo nuestro?'),
  (27, 'sentir', '¿Alguna vez sentiste soledad estando conmigo? ¿Cuándo?'),
  (28, 'sentir', '¿Qué te pone de mal humor aunque no lo digas?'),
  (29, 'sentir', 'Cuando estás triste, ¿qué necesitás de mí: que hable, que escuche o que te abrace?'),
  (30, 'sentir', '¿Qué emoción te cuesta más mostrar?'),
  (31, 'sentir', '¿Cuándo fue la última vez que lloraste y por qué?'),
  (32, 'sentir', '¿Qué te hace sentir en paz?'),
  (33, 'sentir', '¿Hay algo de alguna discusión nuestra que todavía te duela?'),
  (34, 'sentir', '¿Qué te gustaría escuchar más seguido de mí?'),
  (35, 'sentir', '¿Sentís que valoro lo que hacés por nosotros?'),
  (36, 'sentir', '¿Qué es algo que te preocupa y todavía no me contaste?'),
  (37, 'sentir', '¿Qué te enorgullece de vos este año?'),
  (38, 'sentir', 'Cuando te desborda todo, ¿qué es lo que más te calma?'),
  (39, 'sentir', '¿Cuándo te sentiste más cerca mío?'),
  (40, 'sentir', '¿Cuándo te sentiste lejos mío aunque estuviéramos juntos?'),
  (41, 'sentir', '¿Qué te da miedo que yo piense de vos?'),
  (42, 'sentir', '¿Qué te hace sentir orgullo de nosotros?'),
  (43, 'sentir', '¿Qué te pasa por la cabeza cuando no te contesto los mensajes por un rato?'),
  (44, 'sentir', '¿En qué momento del día más me extrañás?'),
  (45, 'sentir', '¿Qué te gustaría sentir más seguido estando conmigo?'),
  (46, 'incomoda', '¿Qué pensaste de mí la primera vez que me viste? Sin filtro.'),
  (47, 'incomoda', '¿Alguna vez sentiste celos de alguien de mi vida? ¿De quién?'),
  (48, 'incomoda', '¿Hay algo que me hayas perdonado pero que todavía te acuerdes?'),
  (49, 'incomoda', '¿Qué te molesta y nunca me dijiste para no pelear?'),
  (50, 'incomoda', '¿Te arrepentís de algo que me dijiste?'),
  (51, 'incomoda', '¿Alguna vez dudaste de lo nuestro? ¿Qué te hizo seguir?'),
  (52, 'incomoda', '¿Qué cosa de tus relaciones anteriores no querés repetir conmigo?'),
  (53, 'incomoda', '¿Alguna vez dijiste una mentira chiquita para evitar una discusión conmigo? ¿Sobre qué?'),
  (54, 'incomoda', '¿Qué es lo más difícil de estar conmigo?'),
  (55, 'incomoda', '¿Qué tema evitás hablar conmigo?'),
  (56, 'incomoda', 'Si pudieras cambiar una sola cosa de mí, ¿cuál sería?'),
  (57, 'incomoda', '¿Qué parte de tu pasado te cuesta contarme?'),
  (58, 'incomoda', '¿Hay algo que tenga otra pareja que conozcas y que te gustaría que tengamos nosotros?'),
  (59, 'incomoda', '¿Alguna vez sentiste que te comparaba con alguien?'),
  (60, 'incomoda', '¿Dónde está para vos el límite con los amigos y amigas cuando estás en pareja?'),
  (61, 'incomoda', '¿Perdonarías una infidelidad? ¿Por qué?'),
  (62, 'incomoda', '¿Qué hago que te hace sentir que no te tomo en serio?'),
  (63, 'incomoda', '¿Qué secreto chiquito tuyo todavía no sé?'),
  (64, 'incomoda', '¿Hay algo de mi forma de ser que te dé un poco de vergüenza ajena?'),
  (65, 'incomoda', '¿Qué harías si sentís que la rutina nos está ganando?'),
  (66, 'incomoda', '¿Te molesta algo de cómo uso el celular cuando estamos juntos?'),
  (67, 'incomoda', '¿Qué es lo que peor llevás de cómo discuto?'),
  (68, 'incomoda', '¿Hay algo que te gustaría probar en la relación y no te animaste a proponer?'),
  (69, 'incomoda', '¿En qué te sentís menos que yo, aunque sepas que no es así?'),
  (70, 'incomoda', '¿Qué te gustaría que te pida perdón, aunque haya pasado hace mucho?'),
  (71, 'pensar', '¿Qué valor no negociarías nunca en una pareja?'),
  (72, 'pensar', '¿Creés en el destino o en que las cosas se construyen?'),
  (73, 'pensar', '¿Qué significa para vos ser fiel, más allá de lo obvio?'),
  (74, 'pensar', '¿Qué es más importante: tener razón o estar en paz?'),
  (75, 'pensar', '¿Cómo manejarías la plata en pareja: todo junto, todo separado o un poco de cada cosa?'),
  (76, 'pensar', '¿Qué es tener éxito para vos?'),
  (77, 'pensar', '¿En qué cambiaste de opinión en el último año?'),
  (78, 'pensar', '¿Qué te enseñó la vida que te hubiera gustado saber antes?'),
  (79, 'pensar', '¿Sos de decir lo que sentís en el momento o de procesarlo primero?'),
  (80, 'pensar', '¿Qué te hace perderle el respeto a alguien?'),
  (81, 'pensar', '¿Cómo es un día perfecto para vos, uno normal, sin viajes ni planes especiales?'),
  (82, 'pensar', '¿En qué no estamos de acuerdo y está bien que no lo estemos?'),
  (83, 'pensar', '¿Cuánto tiempo a solas necesitás y cómo te gusta pedirlo?'),
  (84, 'pensar', '¿Qué significa hogar para vos?'),
  (85, 'pensar', '¿Está bien irse a dormir enojados o hay que arreglarlo antes?'),
  (86, 'pensar', '¿Qué te hace sentir que alguien te respeta?'),
  (87, 'pensar', '¿Qué es algo que defendés aunque todo el mundo piense distinto?'),
  (88, 'pensar', '¿Qué parte de tu forma de ser heredaste y cuál construiste vos?'),
  (89, 'pensar', '¿Qué es lo que más te cuesta perdonar?'),
  (90, 'pensar', '¿Qué harías si nadie te juzgara?'),
  (91, 'pensar', '¿Para vos el amor se siente, se elige o las dos cosas?'),
  (92, 'pensar', '¿Qué es algo que te da muchísima bronca de este mundo?'),
  (93, 'futuro', '¿Dónde te imaginás que vivimos dentro de cinco años?'),
  (94, 'futuro', '¿Qué viaje sí o sí tenemos que hacer juntos?'),
  (95, 'futuro', '¿Cómo te imaginás un domingo nuestro dentro de diez años?'),
  (96, 'futuro', '¿Querés tener hijos? ¿Cuántos y cuándo?'),
  (97, 'futuro', '¿Qué sueño tenés que todavía no te animaste a perseguir?'),
  (98, 'futuro', '¿Qué te gustaría que logremos juntos el año que viene?'),
  (99, 'futuro', '¿Te mudarías a otro país conmigo? ¿A cuál?'),
  (100, 'futuro', '¿Qué te da miedo del futuro?'),
  (101, 'futuro', '¿Cómo nos imaginás de viejitos?'),
  (102, 'futuro', '¿Qué tendría que pasar para que digas «lo logramos»?'),
  (103, 'futuro', 'Casamiento: ¿sí, no o te da igual? Si es que sí, ¿cómo sería?'),
  (104, 'futuro', 'Si tuviéramos una mascota, ¿cuál sería y cómo se llamaría?'),
  (105, 'futuro', '¿Qué te gustaría que aprendamos a hacer juntos?'),
  (106, 'futuro', 'En un mundo ideal, ¿cómo nos repartiríamos las tareas de la casa?'),
  (107, 'futuro', '¿Qué te gustaría que nunca cambie entre nosotros?'),
  (108, 'futuro', '¿Qué cosa nuestra de ahora te gustaría poder contarle a alguien dentro de veinte años?'),
  (109, 'futuro', '¿Qué querés que esté distinto en tu vida dentro de un año?'),
  (110, 'recuerdos', '¿Cuál es tu recuerdo favorito conmigo?'),
  (111, 'recuerdos', '¿Qué cita nuestra repetirías tal cual?'),
  (112, 'recuerdos', '¿Qué momento nuestro te hizo reír hasta llorar?'),
  (113, 'recuerdos', '¿Qué te acordás de nuestra primera conversación?'),
  (114, 'recuerdos', '¿Cuál fue nuestra peor cita y por qué igual estuvo buena?'),
  (115, 'recuerdos', '¿Qué foto nuestra es tu favorita y por qué?'),
  (116, 'recuerdos', '¿Qué canción te hace acordar a mí?'),
  (117, 'recuerdos', '¿Qué recuerdo de tu infancia explica cómo sos hoy?'),
  (118, 'recuerdos', '¿Cuál fue el día más difícil que pasamos juntos?'),
  (119, 'recuerdos', '¿En qué momento sentiste que me conocías de verdad?'),
  (120, 'recuerdos', '¿Qué te dije alguna vez que nunca te olvidaste?'),
  (121, 'recuerdos', '¿Qué regalo te hizo más ilusión en tu vida?'),
  (122, 'recuerdos', '¿Qué pensaste la primera vez que nos dimos un beso?'),
  (123, 'recuerdos', '¿Qué detalle de nuestro primer mes nadie más sabe?'),
  (124, 'recuerdos', '¿Cuál fue el momento en que más orgullo sentiste de mí?'),
  (125, 'afuera', '¿Qué opinás de verdad de mis amigos?'),
  (126, 'afuera', '¿Qué pensás de mi familia? Sin quedar bien.'),
  (127, 'afuera', '¿Cómo llevás que pase tiempo con mis amigos sin vos?'),
  (128, 'afuera', '¿Qué aprendiste de la relación de quienes te criaron?'),
  (129, 'afuera', '¿Hay alguien en tu vida a quien no le termina de cerrar lo nuestro? ¿Cómo lo llevás?'),
  (130, 'afuera', '¿Qué parte de tu familia te gustaría que yo entendiera mejor?'),
  (131, 'afuera', '¿Qué costumbre de tu casa de la infancia te gustaría que tengamos?'),
  (132, 'afuera', 'Fiestas y fechas especiales: ¿con tu familia, con la mía o un poco con cada una?'),
  (133, 'afuera', '¿Te molesta cuando opino de tu familia?'),
  (134, 'afuera', '¿A cuál de tus amigos te da miedo que yo conozca a fondo?'),
  (135, 'afuera', '¿Qué cosas nuestras les contás a tus amigos? ¿Qué cosas no contarías nunca?'),
  (136, 'afuera', '¿Quién te da los mejores consejos sobre lo nuestro?'),
  (137, 'afuera', '¿Qué haría falta para que te sientas parte de mi familia?'),
  (138, 'afuera', '¿Te importa lo que piensen los demás de nosotros?'),
  (139, 'afuera', '¿Qué te gustaría que hagamos distinto a las parejas que conocés?'),
  (140, 'imaginar', 'Si mañana ganamos la lotería, ¿qué es lo primero que hacemos?'),
  (141, 'imaginar', 'Si pudieras revivir un día de lo nuestro, ¿cuál sería?'),
  (142, 'imaginar', 'Si nos conociéramos hoy de nuevo, ¿qué harías distinto?'),
  (143, 'imaginar', 'Si lo nuestro fuera una película, ¿de qué género sería y cómo se llamaría?'),
  (144, 'imaginar', 'Si pudieras leerme la mente un día, ¿qué te gustaría descubrir?'),
  (145, 'imaginar', 'Si tuviéramos que cambiar de vida por completo, ¿qué haríamos?'),
  (146, 'imaginar', 'Si pudieras darle un consejo a tu versión del día que nos conocimos, ¿qué le dirías?'),
  (147, 'imaginar', 'Si me sale un trabajo soñado en otro país, ¿qué hacemos?'),
  (148, 'imaginar', 'Si nos peleamos fuerte, ¿qué te gustaría que haga yo primero?'),
  (149, 'imaginar', 'Si yo fuera una comida, ¿cuál sería?'),
  (150, 'imaginar', 'Si tuvieras que organizarme el cumpleaños perfecto, ¿cómo sería?'),
  (151, 'imaginar', 'Si pudiéramos tener un superpoder de pareja, ¿cuál elegirías?'),
  (152, 'imaginar', 'Si tuvieras que vivir un año en una isla conmigo, ¿qué tres cosas llevarías?'),
  (153, 'imaginar', 'Si pudieras borrar un recuerdo tuyo, ¿lo harías? ¿Cuál?'),
  (154, 'gracias', '¿Qué te gustaría agradecerme y nunca me lo dijiste?'),
  (155, 'gracias', '¿Qué hice esta semana que te hizo bien?'),
  (156, 'gracias', '¿En qué sentís que te ayudo a crecer y en qué sentís que te freno?'),
  (157, 'gracias', '¿Qué te gusta de vos que te gustaría que yo vea más?'),
  (158, 'gracias', '¿Qué cosa mía extrañarías muchísimo si no estuviera?'),
  (159, 'gracias', '¿Por qué cosa chiquita de hoy estás agradecido o agradecida?'),
  (160, 'gracias', '¿Qué te hizo sonreír hoy?'),
  (161, 'gracias', '¿Qué te gustaría que te diga más seguido?')
on conflict (id) do update set tema = excluded.tema, texto = excluded.texto;
-- FIN PREGUNTAS

-- ---------- Funciones ----------
create or replace function privado.hoy() returns date
language sql stable security definer set search_path = '' as $$
  select (now() at time zone coalesce(nullif((select valor from privado.ajustes where clave = 'zona_horaria'), ''), 'Europe/Madrid'))::date
$$;

-- Elige la pregunta de un día (la que hace más tiempo que no sale) y una hora al azar. Arranca cuando están los dos.
create or replace function privado.preparar_dia(p_fecha date) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_zona text := coalesce(nullif((select valor from privado.ajustes where clave = 'zona_horaria'), ''), 'Europe/Madrid');
  v_pregunta int;
begin
  if (select count(*) from public.miembros) < 2 or exists (select 1 from public.preguntas_del_dia where fecha = p_fecha) then
    return;
  end if;
  select p.id into v_pregunta
  from public.preguntas p
  left join lateral (select max(d.fecha) as ultima from public.preguntas_del_dia d where d.pregunta_id = p.id) u on true
  order by u.ultima asc nulls first, random()
  limit 1;
  if v_pregunta is null then
    return;
  end if;
  insert into public.preguntas_del_dia (fecha, pregunta_id, hora)
  values (p_fecha, v_pregunta, ((p_fecha + time '10:00') + random() * interval '12 hours') at time zone v_zona)
  on conflict (fecha) do nothing;
end $$;

-- Deja el aviso de las preguntas que ya salieron y nadie avisó. Devuelve cuántas eran.
create or replace function privado.avisar_preguntas() returns int
language plpgsql security definer set search_path = '' as $$
declare
  v record;
  v_cuantas int := 0;
begin
  for v in
    update public.preguntas_del_dia d set avisada = true
    from public.preguntas p
    where p.id = d.pregunta_id and not d.avisada and d.hora <= now() and d.fecha >= privado.hoy() - 1
    returning d.fecha, p.texto
  loop
    perform privado.avisar('autor', 'pregunta', '💬 La pregunta de hoy', v.texto, '/', 'pregunta:' || v.fecha);
    perform privado.avisar('pareja', 'pregunta', '💬 La pregunta de hoy', v.texto, '/', 'pregunta:' || v.fecha);
    v_cuantas := v_cuantas + 1;
  end loop;
  return v_cuantas;
end $$;

-- La corre el reloj de Supabase cada 5 minutos: prepara el día y, si ya es la hora, manda la notificación
create or replace function privado.pregunta_del_dia() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_url text := nullif(trim((select valor from privado.ajustes where clave = 'url_proyecto')), '');
  v_nuevas int;
begin
  perform privado.preparar_dia(privado.hoy());
  v_nuevas := privado.avisar_preguntas();
  -- También si la app ya dejó el aviso (alguien la abrió justo a esa hora) y todavía no salió al celular
  if (v_nuevas > 0 or exists (select 1 from public.avisos where tipo = 'pregunta' and enviado_en is null and creado_en > now() - interval '1 day'))
     and v_url is not null then
    perform net.http_post(url := rtrim(v_url, '/') || '/functions/v1/enviar-aviso', body := '{}'::jsonb);
  end if;
end $$;

revoke execute on function privado.hoy() from public;
revoke execute on function privado.preparar_dia(date) from public;
revoke execute on function privado.avisar_preguntas() from public;
revoke execute on function privado.pregunta_del_dia() from public;

-- Lo que ve la app: las preguntas que ya salieron, con tu respuesta y la del otro (si ya respondiste)
create or replace function public.preguntas_hechas()
returns table (fecha date, tema text, texto text, autor text, pareja text, respondio_autor boolean, respondio_pareja boolean)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_rol text := privado.mi_rol();
begin
  if v_rol is null then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  perform privado.preparar_dia(privado.hoy());
  perform privado.avisar_preguntas();
  return query
    select d.fecha, p.tema, p.texto,
      case when v_rol = 'autor' or m.texto is not null then ra.texto end,
      case when v_rol = 'pareja' or m.texto is not null then rp.texto end,
      ra.texto is not null, rp.texto is not null
    from public.preguntas_del_dia d
    join public.preguntas p on p.id = d.pregunta_id
    left join public.respuestas ra on ra.fecha = d.fecha and ra.rol = 'autor'
    left join public.respuestas rp on rp.fecha = d.fecha and rp.rol = 'pareja'
    left join public.respuestas m on m.fecha = d.fecha and m.rol = v_rol
    where d.hora <= now()
    order by d.fecha desc
    limit 60;
end $$;

create or replace function public.responder_pregunta(p_fecha date, p_texto text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_rol text := privado.mi_rol();
  v_texto text := trim(coalesce(p_texto, ''));
begin
  if v_rol is null then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if v_texto = '' then
    raise exception 'La respuesta está vacía';
  end if;
  if not exists (select 1 from public.preguntas_del_dia where fecha = p_fecha and hora <= now()) then
    raise exception 'Esa pregunta todavía no salió';
  end if;
  insert into public.respuestas (fecha, rol, texto) values (p_fecha, v_rol, left(v_texto, 2000))
  on conflict (fecha, rol) do nothing;
  if not found then
    return; -- ya había respondido
  end if;
  -- Así el otro celular se entera al momento
  update public.preguntas_del_dia set respondieron = array_append(respondieron, v_rol) where fecha = p_fecha;
  if exists (select 1 from public.respuestas where fecha = p_fecha and rol <> v_rol) then
    perform privado.avisar(privado.otro_rol(), 'pregunta', '💬 Ya están las dos respuestas',
      'Respondió la pregunta del día. Entrá a ver qué puso.', '/', 'pregunta:' || p_fecha);
  else
    perform privado.avisar(privado.otro_rol(), 'pregunta', '💬 Respondió la pregunta del día',
      'Respondé vos para ver qué puso 👀', '/', 'pregunta:' || p_fecha);
  end if;
end $$;

revoke execute on function public.preguntas_hechas() from public, anon;
revoke execute on function public.responder_pregunta(date, text) from public, anon;
grant execute on function public.preguntas_hechas() to authenticated;
grant execute on function public.responder_pregunta(date, text) to authenticated;

-- Cambios al momento en el otro celular
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'preguntas_del_dia') then
    alter publication supabase_realtime add table public.preguntas_del_dia;
  end if;
end $$;

-- ---------- El reloj que manda la pregunta ----------
-- Usa dos extensiones que vienen con Supabase: pg_cron (tareas programadas) y pg_net (pedidos a internet).
do $$
begin
  create extension if not exists pg_net with schema extensions;
  create extension if not exists pg_cron;
exception when others then
  raise notice 'No se pudieron activar pg_cron o pg_net (%). Activalas en Database > Extensions y volvé a ejecutar este archivo.', sqlerrm;
end $$;

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    perform cron.schedule('pregunta-del-dia', '*/5 * * * *', 'select privado.pregunta_del_dia()');
  end if;
end $$;
