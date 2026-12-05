-- Cartas "Abrime cuando…" y récords de los juegos.
-- Pegalo en Supabase > SQL Editor y tocá Run DESPUÉS de esquema.sql y fotos.sql.
-- Se puede ejecutar más de una vez sin problema.

create or replace function privado.mi_rol() returns text
language sql stable security definer set search_path = '' as
$$ select rol from public.miembros where user_id = (select auth.uid()) $$;

create table if not exists public.cartas (
  id uuid primary key default gen_random_uuid(),
  cuando text not null check (char_length(cuando) between 1 and 60),   -- "me extrañes"
  contenido text not null check (char_length(contenido) between 1 and 5000),
  abierta_en timestamptz,
  creado_en timestamptz not null default now()
);

alter table public.cartas enable row level security;
revoke all on public.cartas from anon, authenticated;
grant select, insert, update, delete on public.cartas to authenticated;

drop policy if exists "ver cartas" on public.cartas;
drop policy if exists "escribir cartas" on public.cartas;
drop policy if exists "cambiar cartas" on public.cartas;
drop policy if exists "borrar cartas" on public.cartas;
create policy "ver cartas" on public.cartas for select to authenticated
  using (privado.es_miembro());
create policy "escribir cartas" on public.cartas for insert to authenticated
  with check (privado.es_autor());
create policy "cambiar cartas" on public.cartas for update to authenticated
  using (privado.es_autor()) with check (privado.es_autor());
create policy "borrar cartas" on public.cartas for delete to authenticated
  using (privado.es_autor());

-- La pareja marca una carta como abierta (quien la escribe no la marca al releerla)
create or replace function public.abrir_carta(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if privado.mi_rol() = 'pareja' then
    update public.cartas set abierta_en = coalesce(abierta_en, now()) where id = p_id;
  end if;
end $$;

revoke execute on function public.abrir_carta(uuid) from public, anon;
grant execute on function public.abrir_carta(uuid) to authenticated;

-- Récords: cada uno solo puede guardar los suyos
create table if not exists public.records (
  id uuid primary key default gen_random_uuid(),
  juego text not null check (juego in ('memory')),
  rol text not null default privado.mi_rol() check (rol in ('autor', 'pareja')),
  valor int not null check (valor > 0),
  creado_en timestamptz not null default now()
);

alter table public.records enable row level security;
revoke all on public.records from anon, authenticated;
grant select, insert on public.records to authenticated;

drop policy if exists "ver records" on public.records;
drop policy if exists "guardar mis records" on public.records;
create policy "ver records" on public.records for select to authenticated
  using (privado.es_miembro());
create policy "guardar mis records" on public.records for insert to authenticated
  with check (rol = privado.mi_rol());

-- Cambios al momento en el otro celular
do $$
declare t text;
begin
  foreach t in array array['cartas', 'records'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
