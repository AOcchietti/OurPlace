-- Perfiles: nombre, rol en la app, foto y las respuestas de la bienvenida.
-- Pegalo en Supabase > SQL Editor y tocá Run DESPUÉS de esquema.sql.
-- Se puede ejecutar más de una vez sin problema.

create or replace function privado.mi_rol() returns text
language sql stable security definer set search_path = '' as
$$ select rol from public.miembros where user_id = (select auth.uid()) $$;

create table if not exists public.perfiles (
  rol text primary key check (rol in ('autor', 'pareja')),
  nombre text not null check (char_length(nombre) between 1 and 30),
  titulo text check (char_length(titulo) <= 40),
  siente text check (char_length(siente) <= 60),
  busca text[] not null default '{}' check (cardinality(busca) <= 10),
  foto text check (char_length(foto) <= 200),
  creado_en timestamptz not null default now()
);

alter table public.perfiles enable row level security;
revoke all on public.perfiles from anon, authenticated;
grant select, insert, update on public.perfiles to authenticated;

-- Los dos ven los dos perfiles; cada uno solo cambia el suyo
drop policy if exists "ver perfiles" on public.perfiles;
drop policy if exists "crear mi perfil" on public.perfiles;
drop policy if exists "cambiar mi perfil" on public.perfiles;
create policy "ver perfiles" on public.perfiles for select to authenticated
  using (privado.es_miembro());
create policy "crear mi perfil" on public.perfiles for insert to authenticated
  with check (rol = privado.mi_rol());
create policy "cambiar mi perfil" on public.perfiles for update to authenticated
  using (rol = privado.mi_rol()) with check (rol = privado.mi_rol());

-- Cambios al momento en el otro celular
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'perfiles') then
    alter publication supabase_realtime add table public.perfiles;
  end if;
end $$;
