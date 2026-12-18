-- Versión 2: juegos nuevos (Ahorcado, ¿Qué preferís? y ¿Cuánto me conocés?) y sus notificaciones.
-- Pegalo entero en Supabase > SQL Editor > New query y tocá Run. Se puede ejecutar más de una vez
-- (si Supabase avisa de operaciones "destructivas", es por el cambio de la lista de juegos: confirmá tranquilo).
-- No rompe la versión 1 de la app.

-- ============ Los juegos que se pueden guardar ============
alter table public.partidas drop constraint if exists partidas_juego_check;
alter table public.partidas add constraint partidas_juego_check
  check (juego in ('ajedrez', 'cuatro', 'flota', 'memory', 'tutifruti', 'ahorcado', 'preferis', 'conoces'));
-- Jugadas en un mismo celular (para el podio). ¿Qué preferís? no tiene ganador: no se anota.
alter table public.resultados drop constraint if exists resultados_juego_check;
alter table public.resultados add constraint resultados_juego_check
  check (juego in ('ajedrez', 'cuatro', 'flota', 'memory', 'tutifruti', 'ahorcado', 'conoces'));

create or replace function privado.nombre_juego(j text) returns text
language sql immutable set search_path = '' as
$$ select case j when 'ajedrez' then 'ajedrez' when 'cuatro' then '4 en raya' when 'flota' then 'hundir la flota'
  when 'memory' then 'memory' when 'tutifruti' then 'tutifruti' when 'ahorcado' then 'ahorcado'
  when 'preferis' then '¿Qué preferís?' when 'conoces' then '¿Cuánto me conocés?' else j end $$;

-- ¿Qué preferís?: en cuántas eligieron lo mismo
create or replace function privado.coincidencias(e jsonb) returns int
language sql immutable set search_path = '' as $$
  select count(*)::int
  from jsonb_array_elements(e -> 'elecciones' -> 'autor') with ordinality a(v, i)
  join jsonb_array_elements(e -> 'elecciones' -> 'pareja') with ordinality b(v, i) using (i)
  where a.v = b.v
$$;

-- ¿Cuánto me conocés?: cuántas adivinó "quien" sobre el otro
create or replace function privado.aciertos(e jsonb, quien text) returns int
language sql immutable set search_path = '' as $$
  select count(*)::int
  from jsonb_array_elements(e -> 'respuestas' -> quien -> 'suyas') with ordinality s(v, i)
  join jsonb_array_elements(e -> 'respuestas' -> (case quien when 'autor' then 'pareja' else 'autor' end) -> 'mias') with ordinality m(v, i) using (i)
  where s.v = m.v
$$;

-- ============ Avisos de las partidas (los de antes, más los de los juegos nuevos) ============
create or replace function privado.aviso_partida() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_juego text := privado.nombre_juego(new.juego);
  v_ruta text := '/juegos/' || new.juego;
  v_mios int;
  v_suyos int;
  v_total int;
begin
  if tg_op = 'INSERT' then
    if new.juego = 'preferis' then
      -- La ronda hot no dice de qué va: la notificación se ve en la pantalla bloqueada
      perform privado.avisar(privado.otro_rol(), 'juego',
        case when new.estado ->> 'locura' = 'hot' then '🤫 ¿Qué preferís?' else '🤔 ¿Qué preferís?' end,
        case new.estado ->> 'locura'
          when 'hot' then 'Te mandó una ronda especial. Mejor abrila a solas. 😏'
          when 'morbosas' then 'Te mandó 10 dilemas morbosos. Preparate para pensar (y discutir).'
          when 'tranqui' then 'Te mandó 10 dilemas tranquis. Elegí y vean en cuántos coinciden.'
          else 'Te mandó 10 dilemas que arrancan tranquis y terminan morbosos. Elegí y vean en cuántos coinciden.' end,
        v_ruta, 'turno:' || new.id);
    elsif new.juego = 'conoces' then
      perform privado.avisar(privado.otro_rol(), 'juego', '🧠 ¿Cuánto me conocés?',
        privado.al_azar(array['Te desafió a ver quién conoce más a quién. ¿Aceptás?', 'Quiere comprobar quién conoce más al otro. Entrá a responder. 👀']),
        v_ruta, 'turno:' || new.id);
    elsif new.juego = 'ahorcado' then
      perform privado.avisar(privado.otro_rol(), 'juego', '🌼 Ahorcado',
        'Te dejó una palabra para adivinar' || coalesce(' (pista: ' || nullif(new.estado ->> 'pista', '') || ')', '')
          || '. ¿La sacás antes de que la flor se deshoje?',
        v_ruta, 'turno:' || new.id);
    else
      perform privado.avisar(privado.otro_rol(), 'juego', '🎮 ¡Te desafiaron!',
        privado.al_azar(array[format('Te retó al %s. ¿Aceptás o tenés miedo?', v_juego), format('Partida nueva de %s. Calentá los dedos.', v_juego)]),
        v_ruta, 'turno:' || new.id);
    end if;
  elsif old.ganador is null and new.ganador is not null then
    delete from public.avisos where clave = 'turno:' || new.id and leido_en is null;
    if new.ganador = 'anulada' then
      if new.juego = 'preferis' then
        perform privado.avisar(privado.otro_rol(), 'juego', '🤔 Ronda sin terminar', 'Dejó la ronda de ¿Qué preferís? sin terminar.', v_ruta);
      else
        perform privado.avisar(privado.otro_rol(), 'juego', '🚫 Partida anulada',
          format('Anuló la partida de %s. Queda sin ganador y no cuenta para el podio.', v_juego), v_ruta);
      end if;
    elsif new.juego = 'preferis' then
      v_mios := privado.coincidencias(new.estado);
      v_total := jsonb_array_length(new.estado -> 'preguntas');
      perform privado.avisar(privado.otro_rol(), 'juego', '💞 ¿Qué preferís?',
        format('Coincidieron en %s de %s. %s Entrá a ver en cuáles.', v_mios, v_total,
          case when new.estado ->> 'locura' = 'hot' then '😏'
            when v_mios = v_total then 'Almas gemelas. 💍' when v_mios >= v_total * 0.7 then 'Muy en sintonía.'
            when v_mios >= v_total * 0.4 then 'Lo justo para no aburrirse.' else 'Los opuestos se atraen… ¿no?' end),
        v_ruta);
    elsif new.estado ->> 'fin' = 'tiempo' then
      if new.ganador = privado.mi_rol() then
        perform privado.avisar(privado.otro_rol(), 'juego', '⏰ Se te acabó el tiempo',
          format('Perdiste por tiempo al %s. La próxima, menos pensar y más mover.', v_juego), v_ruta);
      else
        perform privado.avisar(privado.otro_rol(), 'juego', '🏆 ¡Ganaste por tiempo!',
          format('Se le acabó el reloj al %s. Victoria para vos.', v_juego), v_ruta);
      end if;
    elsif new.estado ->> 'fin' = 'abandono' then
      perform privado.avisar(privado.otro_rol(), 'juego', '🏆 ¡Ganaste!', format('Se rindió al %s. Victoria para vos.', v_juego), v_ruta);
    elsif new.juego = 'conoces' then
      -- El aviso le llega a quien no anotó el resultado
      v_suyos := privado.aciertos(new.estado, privado.otro_rol());
      v_mios := privado.aciertos(new.estado, privado.mi_rol());
      v_total := jsonb_array_length(new.estado -> 'preguntas');
      if new.ganador = 'empate' then
        perform privado.avisar(privado.otro_rol(), 'juego', '🧠 Empate',
          format('Los dos acertaron %s de %s. Se conocen igual de bien. 💞', v_suyos, v_total), v_ruta);
      elsif new.ganador = privado.otro_rol() then
        perform privado.avisar(privado.otro_rol(), 'juego', '🏆 ¡Ganaste!',
          format('Acertaste %s de %s sobre su vida (y acertó %s sobre la tuya). Conocés más de lo que pensabas. 🧠', v_suyos, v_total, v_mios), v_ruta);
      else
        perform privado.avisar(privado.otro_rol(), 'juego', '😏 Te conoce mejor',
          format('Acertó %s de %s sobre vos; vos, %s sobre su vida. ¿Revancha?', v_mios, v_total, v_suyos), v_ruta);
      end if;
    elsif new.juego = 'ahorcado' then
      if new.ganador = privado.mi_rol() then
        perform privado.avisar(privado.otro_rol(), 'juego', '🌼 Adivinó tu palabra',
          format('Sacó "%s". Esta vez ganó. ¿Revancha?', new.estado ->> 'palabra'), v_ruta);
      else
        perform privado.avisar(privado.otro_rol(), 'juego', '🏆 ¡Ganaste!',
          format('No pudo con "%s": la flor se quedó sin pétalos. 🥀', new.estado ->> 'palabra'), v_ruta);
      end if;
    elsif new.ganador = 'empate' then
      perform privado.avisar(privado.otro_rol(), 'juego', '🤝 Empate', format('Empataron al %s. Hay que desempatar.', v_juego), v_ruta);
    elsif new.ganador = privado.mi_rol() then
      perform privado.avisar(privado.otro_rol(), 'juego', '🏆 Perdiste… por ahora',
        privado.al_azar(array[format('Te ganó al %s. ¿Revancha?', v_juego), format('Ganó al %s y lo va a recordar por semanas. ¿Revancha?', v_juego)]),
        v_ruta);
    else
      perform privado.avisar(privado.otro_rol(), 'juego', '🏆 ¡Ganaste!', format('Le ganaste al %s. Sumás un punto en el podio.', v_juego), v_ruta);
    end if;
  elsif new.ganador is null and new.turno is distinct from old.turno and new.turno = privado.otro_rol() then
    perform privado.avisar(new.turno, 'juego', '🎲 Te toca',
      privado.al_azar(array[format('Te toca en %s. Sin apuro… bueno, un poco.', v_juego), format('Es tu turno en %s. La partida te extraña.', v_juego)]),
      v_ruta, 'turno:' || new.id);
  end if;
  return null;
end $$;

-- ============ Juegos donde cada uno juega su parte ============
-- Guarda estado[clave][tu rol] sin pisar lo del otro, aunque jueguen a la vez.
create or replace function public.partida_poner(p_id uuid, p_clave text, p_valor jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_rol text := privado.mi_rol();
  v_otro text := privado.otro_rol();
  v_partida public.partidas;
  v_estado jsonb;
  v_ruta text;
  v_ms bigint;
begin
  if v_rol is null then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  select * into v_partida from public.partidas where id = p_id for update;
  if not found or v_partida.ganador is not null then
    raise exception 'Esa partida ya terminó';
  end if;
  if not ((v_partida.juego = 'memory' and p_clave in ('inicio', 'tiempos'))
       or (v_partida.juego = 'tutifruti' and p_clave in ('inicio', 'respuestas', 'correcciones'))
       or (v_partida.juego = 'preferis' and p_clave = 'elecciones')
       or (v_partida.juego = 'conoces' and p_clave = 'respuestas')) then
    raise exception 'Ese dato no va en este juego';
  end if;
  if coalesce(jsonb_typeof(v_partida.estado -> p_clave -> v_rol), 'null') <> 'null' then
    return; -- ya estaba: no se cambia
  end if;
  v_estado := jsonb_set(v_partida.estado, array[p_clave],
    coalesce(v_partida.estado -> p_clave, '{}'::jsonb) || jsonb_build_object(v_rol, p_valor));
  update public.partidas set estado = v_estado where id = p_id;

  v_ruta := '/juegos/' || v_partida.juego;
  if v_partida.juego = 'memory' and p_clave = 'tiempos' and v_estado -> 'tiempos' -> v_otro is null then
    v_ms := coalesce((p_valor ->> 'ms')::bigint, 0);
    perform privado.avisar(v_otro, 'juego', '🧠 Memory: ya jugó',
      format('Tardó %s:%s. ¿Le ganás?', v_ms / 60000, lpad(((v_ms / 1000) % 60)::text, 2, '0')), v_ruta, 'turno:' || p_id);
  elsif v_partida.juego = 'tutifruti' and p_clave = 'respuestas' then
    if v_estado -> 'respuestas' -> v_otro is null then
      perform privado.avisar(v_otro, 'juego', '🍉 ¡Basta!',
        format('Ya completó el tutifruti con la %s. Te toca a vos.', v_estado ->> 'letra'), v_ruta, 'turno:' || p_id);
    else
      perform privado.avisar(v_otro, 'juego', '🍉 Hora de corregir',
        'Ya están las respuestas de los dos. Entrá a tachar las que no valen.', v_ruta, 'turno:' || p_id);
    end if;
  elsif v_partida.juego = 'tutifruti' and p_clave = 'correcciones' and v_estado -> 'correcciones' -> v_otro is null then
    perform privado.avisar(v_otro, 'juego', '🍉 Te corrigió',
      'Ya corrigió tus respuestas. Corregí las suyas y se ve quién ganó.', v_ruta, 'turno:' || p_id);
  elsif v_partida.juego = 'preferis' and v_estado -> 'elecciones' -> v_otro is null then
    perform privado.avisar(v_otro, 'juego', '🤔 ¿Qué preferís?',
      'Ya eligió. Te toca a vos para ver en cuántos coinciden.', v_ruta, 'turno:' || p_id);
  elsif v_partida.juego = 'conoces' and v_estado -> 'respuestas' -> v_otro is null then
    perform privado.avisar(v_otro, 'juego', '🧠 ¿Cuánto me conocés?',
      'Ya respondió sobre sí y adivinó lo tuyo. Te toca. 👀', v_ruta, 'turno:' || p_id);
  end if;
end $$;
revoke execute on function public.partida_poner(uuid, text, jsonb) from public, anon;
grant execute on function public.partida_poner(uuid, text, jsonb) to authenticated;

-- Para ver que quedó bien (en Results)
select privado.nombre_juego('conoces') = '¿Cuánto me conocés?' as listo;
