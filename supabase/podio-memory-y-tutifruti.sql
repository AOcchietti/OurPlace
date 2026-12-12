-- Podio, memory a distancia, tutifruti y partidas anuladas.
-- Pegalo en Supabase > SQL Editor y tocá Run DESPUÉS de juegos-y-pregunta-del-dia.sql.
-- Se puede ejecutar más de una vez (si Supabase avisa de operaciones "destructivas",
-- es por el cambio de las reglas de la tabla de partidas: confirmá tranquilo).

-- ============ Juegos nuevos y partidas anuladas (no cuentan para el podio) ============
alter table public.partidas drop constraint if exists partidas_juego_check;
alter table public.partidas add constraint partidas_juego_check
  check (juego in ('ajedrez', 'cuatro', 'flota', 'memory', 'tutifruti'));
alter table public.partidas drop constraint if exists partidas_ganador_check;
alter table public.partidas add constraint partidas_ganador_check
  check (ganador in ('autor', 'pareja', 'empate', 'anulada'));

create or replace function privado.nombre_juego(j text) returns text
language sql immutable set search_path = '' as
$$ select case j when 'ajedrez' then 'ajedrez' when 'cuatro' then '4 en raya' when 'flota' then 'hundir la flota'
  when 'memory' then 'memory' when 'tutifruti' then 'tutifruti' else j end $$;

-- ============ Avisos de las partidas ============
create or replace function privado.aviso_partida() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_juego text := privado.nombre_juego(new.juego);
  v_ruta text := '/juegos/' || new.juego;
begin
  if tg_op = 'INSERT' then
    perform privado.avisar(privado.otro_rol(), 'juego', '🎮 ¡Te desafiaron!',
      privado.al_azar(array[format('Te retó al %s. ¿Aceptás o tenés miedo?', v_juego), format('Partida nueva de %s. Calentá los dedos.', v_juego)]),
      v_ruta, 'turno:' || new.id);
  elsif old.ganador is null and new.ganador is not null then
    delete from public.avisos where clave = 'turno:' || new.id and leido_en is null;
    if new.ganador = 'anulada' then
      perform privado.avisar(privado.otro_rol(), 'juego', '🚫 Partida anulada',
        format('Anuló la partida de %s. Queda sin ganador y no cuenta para el podio.', v_juego), v_ruta);
    elsif new.ganador = 'empate' then
      perform privado.avisar(privado.otro_rol(), 'juego', '🤝 Empate', format('Empataron al %s. Hay que desempatar.', v_juego), v_ruta);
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

-- ============ Juegos donde cada uno juega su parte (memory a distancia, tutifruti) ============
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
       or (v_partida.juego = 'tutifruti' and p_clave in ('inicio', 'respuestas', 'correcciones'))) then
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
  end if;
end $$;
revoke execute on function public.partida_poner(uuid, text, jsonb) from public, anon;
grant execute on function public.partida_poner(uuid, text, jsonb) to authenticated;

-- ============ Partidas jugadas en un mismo celular (solo quién ganó, para el podio) ============
create table if not exists public.resultados (
  id uuid primary key default gen_random_uuid(),
  juego text not null check (juego in ('ajedrez', 'cuatro', 'flota', 'memory', 'tutifruti')),
  ganador text not null check (ganador in ('autor', 'pareja', 'empate')),
  anotado_por text not null default privado.mi_rol() check (anotado_por in ('autor', 'pareja')),
  creado_en timestamptz not null default now()
);
alter table public.resultados enable row level security;
revoke all on public.resultados from anon, authenticated;
grant select, insert on public.resultados to authenticated;
drop policy if exists "ver resultados" on public.resultados;
drop policy if exists "anotar resultados" on public.resultados;
create policy "ver resultados" on public.resultados for select to authenticated using (privado.es_miembro());
create policy "anotar resultados" on public.resultados for insert to authenticated
  with check (privado.es_miembro() and anotado_por = privado.mi_rol());

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'resultados') then
    alter publication supabase_realtime add table public.resultados;
  end if;
end $$;
