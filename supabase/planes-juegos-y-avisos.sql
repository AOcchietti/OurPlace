-- Valoraciones y fotos de los planes, partidas de juegos, buzón de avisos y notificaciones.
-- Pegalo en Supabase > SQL Editor y tocá Run DESPUÉS de registro.sql.
-- Se puede ejecutar más de una vez sin problema.

create or replace function privado.mi_rol() returns text
language sql stable security definer set search_path = '' as
$$ select rol from public.miembros where user_id = (select auth.uid()) $$;

create or replace function privado.otro_rol() returns text
language sql stable security definer set search_path = '' as
$$ select case privado.mi_rol() when 'autor' then 'pareja' when 'pareja' then 'autor' end $$;

-- ============ Planes: estrellas, comentario y fotos ============

create table if not exists public.valoraciones (
  evento_id uuid not null references public.eventos (id) on delete cascade,
  rol text not null default privado.mi_rol() check (rol in ('autor', 'pareja')),
  estrellas int not null check (estrellas between 1 and 5),
  comentario text not null default '' check (char_length(comentario) <= 500),
  actualizado_en timestamptz not null default now(),
  primary key (evento_id, rol)
);
alter table public.valoraciones enable row level security;
revoke all on public.valoraciones from anon, authenticated;
grant select, insert, update on public.valoraciones to authenticated;
drop policy if exists "ver valoraciones" on public.valoraciones;
drop policy if exists "crear mi valoracion" on public.valoraciones;
drop policy if exists "cambiar mi valoracion" on public.valoraciones;
create policy "ver valoraciones" on public.valoraciones for select to authenticated using (privado.es_miembro());
create policy "crear mi valoracion" on public.valoraciones for insert to authenticated with check (rol = privado.mi_rol());
create policy "cambiar mi valoracion" on public.valoraciones for update to authenticated
  using (rol = privado.mi_rol()) with check (rol = privado.mi_rol());

-- Las fotos de un plan van a la galería y además quedan unidas al plan
alter table public.fotos add column if not exists evento_id uuid references public.eventos (id) on delete set null;
create index if not exists fotos_evento on public.fotos (evento_id);

-- ============ Juegos por turnos ============

create table if not exists public.partidas (
  id uuid primary key default gen_random_uuid(),
  juego text not null check (juego in ('ajedrez', 'cuatro', 'flota')),
  estado jsonb not null,
  turno text not null check (turno in ('autor', 'pareja')),
  ganador text check (ganador in ('autor', 'pareja', 'empate')),
  creada_por text not null default privado.mi_rol() check (creada_por in ('autor', 'pareja')),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
alter table public.partidas enable row level security;
revoke all on public.partidas from anon, authenticated;
grant select, insert, update, delete on public.partidas to authenticated;
drop policy if exists "los dos" on public.partidas;
create policy "los dos" on public.partidas for all to authenticated
  using (privado.es_miembro()) with check (privado.es_miembro());

create or replace function privado.al_actualizar() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.actualizado_en := now();
  return new;
end $$;
drop trigger if exists al_actualizar on public.partidas;
create trigger al_actualizar before update on public.partidas for each row execute function privado.al_actualizar();

-- ============ Buzón de avisos ============

create table if not exists public.avisos (
  id uuid primary key default gen_random_uuid(),
  para text not null check (para in ('autor', 'pareja')),
  tipo text not null,
  titulo text not null,
  cuerpo text not null,
  ruta text not null default '/',
  clave text,
  cantidad int not null default 1,
  leido_en timestamptz,
  enviado_en timestamptz,
  creado_en timestamptz not null default now()
);
create index if not exists avisos_para on public.avisos (para, creado_en desc);
alter table public.avisos enable row level security;
revoke all on public.avisos from anon, authenticated;
grant select, delete on public.avisos to authenticated;
grant update (leido_en) on public.avisos to authenticated;   -- solo se puede marcar como leído
drop policy if exists "ver mis avisos" on public.avisos;
drop policy if exists "marcar mis avisos" on public.avisos;
drop policy if exists "borrar mis avisos" on public.avisos;
create policy "ver mis avisos" on public.avisos for select to authenticated using (para = privado.mi_rol());
create policy "marcar mis avisos" on public.avisos for update to authenticated
  using (para = privado.mi_rol()) with check (para = privado.mi_rol());
create policy "borrar mis avisos" on public.avisos for delete to authenticated using (para = privado.mi_rol());

-- Celulares donde cada uno activó las notificaciones
create table if not exists public.suscripciones (
  endpoint text primary key check (char_length(endpoint) <= 1000),
  rol text not null default privado.mi_rol() check (rol in ('autor', 'pareja')),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  creado_en timestamptz not null default now()
);
alter table public.suscripciones enable row level security;
revoke all on public.suscripciones from anon, authenticated;
grant select, insert, update, delete on public.suscripciones to authenticated;
drop policy if exists "mis celulares" on public.suscripciones;
create policy "mis celulares" on public.suscripciones for all to authenticated
  using (rol = privado.mi_rol()) with check (rol = privado.mi_rol());

-- ---------- Ayudantes ----------

create or replace function privado.al_azar(opciones text[]) returns text
language sql volatile set search_path = '' as
$$ select opciones[1 + floor(random() * array_length(opciones, 1))::int] $$;

create or replace function privado.dia(f date) returns text
language sql immutable set search_path = '' as $$
  select extract(day from f)::int || ' de ' || (array['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
    'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'])[extract(month from f)::int]
$$;

create or replace function privado.nombre_juego(j text) returns text
language sql immutable set search_path = '' as
$$ select case j when 'ajedrez' then 'ajedrez' when 'cuatro' then '4 en raya' when 'flota' then 'hundir la flota' else j end $$;

-- Deja un aviso. Con "clave", si ya hay uno igual sin leer, lo actualiza en vez de repetirlo.
create or replace function privado.avisar(p_para text, p_tipo text, p_titulo text, p_cuerpo text, p_ruta text, p_clave text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_para is null or not exists (select 1 from public.miembros where rol = p_para) then
    return;   -- todavía no tiene cuenta: no se acumulan avisos
  end if;
  if p_clave is not null then
    update public.avisos
      set titulo = p_titulo, cuerpo = p_cuerpo, ruta = p_ruta, cantidad = cantidad + 1, creado_en = now(), enviado_en = null
      where clave = p_clave and para = p_para and leido_en is null;
    if found then
      return;
    end if;
  end if;
  insert into public.avisos (para, tipo, titulo, cuerpo, ruta, clave) values (p_para, p_tipo, p_titulo, p_cuerpo, p_ruta, p_clave);
end $$;

revoke execute on function privado.avisar(text, text, text, text, text, text) from public;

-- ---------- Avisos automáticos: graciosos y cariñosos ----------

create or replace function privado.aviso_regalo() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  nivel text := case new.nivel when 'brote' then 'Brote' when 'flor' then 'Flor' when 'ramo' then 'Ramo' else 'Jardín' end;
begin
  if tg_op = 'INSERT' then
    perform privado.avisar(privado.otro_rol(), 'regalo',
      privado.al_azar(array['¡Regalo nuevo! 🎁', 'Llegó algo para vos 🎁', 'Psst… hay un regalo 🎁']),
      privado.al_azar(array[
        format('Alguien dejó un regalo nivel %s en tu rincón. No fue Papá Noel.', nivel),
        format('Hay un %s esperándote. Andá a verlo antes de que se ponga celoso.', nivel),
        'Llegó un regalo nuevo. Pista: te quieren mucho.']),
      '/regalos');
  elsif old.abierto_en is null and new.abierto_en is not null then
    perform privado.avisar(privado.otro_rol(), 'regalo', '¡Abrió un regalo! 🎉',
      privado.al_azar(array[
        format('Abrió "%s". Preparate para los mimos.', new.titulo),
        format('"%s" ya está abierto. Misión cumplida.', new.titulo)]),
      '/regalos');
  end if;
  return null;
end $$;
drop trigger if exists aviso on public.regalos;
create trigger aviso after insert or update on public.regalos for each row execute function privado.aviso_regalo();

create or replace function privado.aviso_evento() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.avisar(privado.otro_rol(), 'evento',
    privado.al_azar(array['📅 Plan nuevo', '📅 Se viene algo lindo', '📅 Agendá esto']),
    privado.al_azar(array[
      format('"%s", el %s. Andá eligiendo outfit.', new.titulo, privado.dia(new.fecha)),
      format('Se viene "%s" el %s. Anotalo en el corazón (y en el calendario).', new.titulo, privado.dia(new.fecha)),
      format('"%s" el %s. Ya hay plan, ya hay ilusión.', new.titulo, privado.dia(new.fecha))]),
    '/calendario/' || new.id);
  return null;
end $$;
drop trigger if exists aviso on public.eventos;
create trigger aviso after insert on public.eventos for each row execute function privado.aviso_evento();

create or replace function privado.aviso_carta() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform privado.avisar(privado.otro_rol(), 'carta', '💌 Carta nueva',
      privado.al_azar(array[
        format('Te dejaron una carta: "Abrime cuando %s". Solo cuando toque, eh.', new.cuando),
        format('Hay una carta nueva para cuando %s. Aguantá la intriga.', new.cuando)]),
      '/cartas');
  elsif old.abierta_en is null and new.abierta_en is not null then
    perform privado.avisar(privado.otro_rol(), 'carta', '💌 Abrió una carta',
      format('Leyó "Abrime cuando %s". Seguro sonrió.', new.cuando), '/cartas');
  end if;
  return null;
end $$;
drop trigger if exists aviso on public.cartas;
create trigger aviso after insert or update on public.cartas for each row execute function privado.aviso_carta();

create or replace function privado.aviso_foto() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_para text := privado.otro_rol();
begin
  if v_para is null or not exists (select 1 from public.miembros where rol = v_para) then
    return null;
  end if;
  -- Si sube varias seguidas, llega un solo aviso que va sumando
  update public.avisos
    set titulo = '📸 Fotos nuevas', cantidad = cantidad + 1,
        cuerpo = format('Subió %s fotos nuevas. Spoiler: salen lindos.', cantidad + 1), creado_en = now(), enviado_en = null
    where clave = 'fotos' and para = v_para and leido_en is null;
  if not found then
    perform privado.avisar(v_para, 'foto', '📸 Foto nueva',
      privado.al_azar(array['Hay una foto nueva en la galería. Spoiler: salen lindos.', 'Subió una foto. Andá a mirarla, que vale la pena.']),
      '/galeria', 'fotos');
  end if;
  return null;
end $$;
drop trigger if exists aviso on public.fotos;
create trigger aviso after insert on public.fotos for each row execute function privado.aviso_foto();

create or replace function privado.aviso_valoracion() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_titulo text;
begin
  if tg_op = 'UPDATE' and old.estrellas = new.estrellas and old.comentario = new.comentario then
    return null;
  end if;
  select titulo into v_titulo from public.eventos where id = new.evento_id;
  perform privado.avisar(privado.otro_rol(), 'valoracion',
    '⭐ ' || new.estrellas || case when new.estrellas = 1 then ' estrella' else ' estrellas' end,
    format('Le puso %s a "%s".', new.estrellas || case when new.estrellas = 1 then ' estrella' else ' estrellas' end, v_titulo)
      || case when new.estrellas = 5 then ' ¡Diez puntos!' when new.estrellas <= 2 then ' Uh, hay que mejorar.' else '' end
      || case when new.comentario <> '' then format(' Dice: "%s"', left(new.comentario, 80)) else '' end,
    '/calendario/' || new.evento_id, 'valoracion:' || new.evento_id);
  return null;
end $$;
drop trigger if exists aviso on public.valoraciones;
create trigger aviso after insert or update on public.valoraciones for each row execute function privado.aviso_valoracion();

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
drop trigger if exists aviso on public.partidas;
create trigger aviso after insert or update on public.partidas for each row execute function privado.aviso_partida();

create or replace function privado.aviso_record() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_mejor int;
begin
  select min(valor) into v_mejor from public.records where juego = new.juego and rol = privado.otro_rol();
  if v_mejor is not null and new.valor < v_mejor then
    perform privado.avisar(privado.otro_rol(), 'record', '🧠 Récord superado',
      format('Te ganó en el memory: %s movimientos. Esto no se queda así.', new.valor), '/juegos/memory');
  end if;
  return null;
end $$;
drop trigger if exists aviso on public.records;
create trigger aviso after insert on public.records for each row execute function privado.aviso_record();

create or replace function privado.aviso_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.avisar(privado.otro_rol(), 'perfil', format('%s ya está en el rincón 💞', new.nombre),
    format('Terminó la bienvenida. Rol: %s.', coalesce(new.titulo, 'sin elegir'))
      || case when new.siente is not null then format(' Dice que siente: "%s".', new.siente) else '' end,
    '/');
  return null;
end $$;
drop trigger if exists aviso on public.perfiles;
create trigger aviso after insert on public.perfiles for each row execute function privado.aviso_perfil();

-- Para la función que manda las notificaciones al celular (solo la puede usar el servidor)
create or replace function public.tomar_avisos_pendientes()
returns table (id uuid, para text, titulo text, cuerpo text, ruta text)
language sql volatile security definer set search_path = '' as $$
  update public.avisos a set enviado_en = now()
  where a.enviado_en is null and a.creado_en > now() - interval '1 day'
  returning a.id, a.para, a.titulo, a.cuerpo, a.ruta
$$;
revoke execute on function public.tomar_avisos_pendientes() from public, anon, authenticated;
grant execute on function public.tomar_avisos_pendientes() to service_role;

-- Cambios al momento en el otro celular
do $$
declare t text;
begin
  foreach t in array array['valoraciones', 'partidas', 'avisos'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ============ Claves de las notificaciones ============
-- Las crea sola la función enviar-aviso la primera vez; nadie tiene que copiarlas.
create table if not exists privado.ajustes (
  clave text primary key,
  valor text not null default ''
);

create or replace function public.claves_push() returns table (publica text, privada text)
language sql stable security definer set search_path = '' as $$
  select (select valor from privado.ajustes where clave = 'vapid_publica'),
         (select valor from privado.ajustes where clave = 'vapid_privada')
$$;

create or replace function public.guardar_claves_push(p_publica text, p_privada text) returns void
language sql volatile security definer set search_path = '' as $$
  insert into privado.ajustes (clave, valor) values ('vapid_publica', p_publica), ('vapid_privada', p_privada)
  on conflict (clave) do nothing
$$;

revoke execute on function public.claves_push() from public, anon, authenticated;
revoke execute on function public.guardar_claves_push(text, text) from public, anon, authenticated;
grant execute on function public.claves_push() to service_role;
grant execute on function public.guardar_claves_push(text, text) to service_role;
