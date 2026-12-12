-- Chat privado entre los dos, con notificación al celular.
-- Pegalo en Supabase > SQL Editor y tocá Run DESPUÉS de albumes-ajustes-y-audios.sql.
-- Se puede ejecutar más de una vez.

-- ============ Mensajes ============
create table if not exists public.mensajes (
  id uuid primary key default gen_random_uuid(),
  de text not null default privado.mi_rol() check (de in ('autor', 'pareja')),
  texto text not null check (char_length(trim(texto)) between 1 and 2000),
  creado_en timestamptz not null default now()
);
create index if not exists mensajes_fecha on public.mensajes (creado_en desc);

alter table public.mensajes enable row level security;
revoke all on public.mensajes from anon, authenticated;
grant select, delete on public.mensajes to authenticated;
grant insert (texto) on public.mensajes to authenticated;   -- quién lo manda y cuándo lo pone la base
drop policy if exists "leer el chat" on public.mensajes;
drop policy if exists "escribir en el chat" on public.mensajes;
drop policy if exists "borrar lo mío" on public.mensajes;
create policy "leer el chat" on public.mensajes for select to authenticated using (privado.es_miembro());
create policy "escribir en el chat" on public.mensajes for insert to authenticated with check (de = privado.mi_rol());
create policy "borrar lo mío" on public.mensajes for delete to authenticated using (de = privado.mi_rol());

-- ============ Hasta dónde leyó cada uno (para el "Visto" y los no leídos) ============
-- "mirando_hasta": mientras tenés el chat abierto se renueva cada 20 segundos;
-- así no te llega una notificación de un mensaje que ya estás viendo.
create table if not exists public.chat_lecturas (
  rol text primary key check (rol in ('autor', 'pareja')),
  leido_hasta timestamptz not null default now(),
  mirando_hasta timestamptz
);
alter table public.chat_lecturas enable row level security;
revoke all on public.chat_lecturas from anon, authenticated;
grant select on public.chat_lecturas to authenticated;
drop policy if exists "ver lecturas" on public.chat_lecturas;
create policy "ver lecturas" on public.chat_lecturas for select to authenticated using (privado.es_miembro());

-- La app avisa que estás en el chat (true) o que saliste (false). Además marca todo como leído.
create or replace function public.chat_mirando(p_activo boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_rol text := privado.mi_rol();
begin
  if v_rol is null then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  insert into public.chat_lecturas as l (rol, leido_hasta, mirando_hasta)
  values (v_rol, now(), case when p_activo then now() + interval '40 seconds' end)
  on conflict (rol) do update set leido_hasta = excluded.leido_hasta, mirando_hasta = excluded.mirando_hasta;
  -- Las notificaciones de mensajes que ya leíste dejan de contar
  update public.avisos set leido_en = now() where para = v_rol and tipo = 'mensaje' and leido_en is null;
end $$;
revoke execute on function public.chat_mirando(boolean) from public, anon;
grant execute on function public.chat_mirando(boolean) to authenticated;

-- ============ Notificación de cada mensaje ============
-- No se guarda en el buzón de la campanita (la app los filtra por tipo 'mensaje'):
-- solo sirve para que llegue la notificación al celular. Si llegan varios seguidos sin leer,
-- es una sola notificación que se va actualizando con el último mensaje.
create or replace function privado.aviso_mensaje() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_para text := case new.de when 'autor' then 'pareja' else 'autor' end;
  v_nombre text := coalesce((select nombre from public.perfiles where rol = new.de), 'Mensaje nuevo');
  v_texto text := left(new.texto, 140);
begin
  if not exists (select 1 from public.miembros where rol = v_para) then
    return null;
  end if;
  -- Si lo está viendo en este momento, no hace falta notificar
  if exists (select 1 from public.chat_lecturas where rol = v_para and mirando_hasta > now()) then
    return null;
  end if;
  update public.avisos
    set titulo = format('💬 %s (%s mensajes)', v_nombre, cantidad + 1), cuerpo = v_texto,
        cantidad = cantidad + 1, creado_en = now(), enviado_en = null
    where clave = 'chat' and para = v_para and leido_en is null;
  if not found then
    perform privado.avisar(v_para, 'mensaje', '💬 ' || v_nombre, v_texto, '/chat', 'chat');
  end if;
  return null;
end $$;
drop trigger if exists aviso on public.mensajes;
create trigger aviso after insert on public.mensajes for each row execute function privado.aviso_mensaje();

-- Cambios al momento en el otro celular
do $$
declare t text;
begin
  foreach t in array array['mensajes', 'chat_lecturas'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
