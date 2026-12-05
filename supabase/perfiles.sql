-- Perfiles: nombre, rol en la app, foto y las respuestas de la bienvenida.
-- Pegalo en Supabase > SQL Editor y tocá Run DESPUÉS de cartas-y-records.sql (una sola vez).

create table public.perfiles (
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
create policy "ver perfiles" on public.perfiles for select to authenticated
  using (privado.es_miembro());
create policy "crear mi perfil" on public.perfiles for insert to authenticated
  with check (rol = privado.mi_rol());
create policy "cambiar mi perfil" on public.perfiles for update to authenticated
  using (rol = privado.mi_rol()) with check (rol = privado.mi_rol());

alter publication supabase_realtime add table public.perfiles;
