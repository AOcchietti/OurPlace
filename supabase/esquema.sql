-- Nuestro rincón: tablas y reglas de acceso.
-- Pegalo entero en Supabase > SQL Editor > New query y tocá Run. Se ejecuta una sola vez.

create table public.miembros (
  user_id uuid primary key references auth.users (id) on delete cascade,
  rol text not null unique check (rol in ('autor', 'pareja'))  -- como máximo dos personas
);

create table public.eventos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(titulo) between 1 and 80),
  fecha date not null,
  hora text check (hora ~ '^\d{2}:\d{2}$')
);

create table public.planes (
  id uuid primary key default gen_random_uuid(),
  texto text not null check (char_length(texto) between 1 and 40),
  creado_en timestamptz not null default now()
);

-- Lo que se puede ver de un regalo antes de abrirlo
create table public.regalos (
  id uuid primary key default gen_random_uuid(),
  nivel text not null check (nivel in ('brote', 'flor', 'ramo', 'jardin')),
  titulo text not null check (char_length(titulo) between 1 and 60),
  metodo text not null check (metodo in ('libre', 'fecha', 'codigo')),
  fecha date,
  abierto_en timestamptz,
  entregado boolean not null default false,
  creado_en timestamptz not null default now(),
  check (metodo <> 'fecha' or fecha is not null)
);

-- Lo secreto va aparte: la pareja no puede leerlo hasta abrir el regalo
create table public.regalo_secretos (
  regalo_id uuid primary key references public.regalos (id) on delete cascade,
  contenido text not null,
  codigo text
);

-- Funciones auxiliares fuera de la API
create schema privado;
grant usage on schema privado to authenticated;

create function privado.es_miembro() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.miembros where user_id = (select auth.uid())) $$;

create function privado.es_autor() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.miembros where user_id = (select auth.uid()) and rol = 'autor') $$;

alter table public.miembros enable row level security;
alter table public.eventos enable row level security;
alter table public.planes enable row level security;
alter table public.regalos enable row level security;
alter table public.regalo_secretos enable row level security;

revoke all on public.miembros, public.eventos, public.planes, public.regalos, public.regalo_secretos from anon, authenticated;
grant select on public.miembros to authenticated;
grant select, insert, update, delete on public.eventos, public.planes, public.regalos, public.regalo_secretos to authenticated;

create policy "ver mi rol" on public.miembros for select to authenticated
  using (user_id = (select auth.uid()));

create policy "los dos" on public.eventos for all to authenticated
  using (privado.es_miembro()) with check (privado.es_miembro());
create policy "los dos" on public.planes for all to authenticated
  using (privado.es_miembro()) with check (privado.es_miembro());

create policy "ver regalos" on public.regalos for select to authenticated
  using (privado.es_miembro());
create policy "crear regalos" on public.regalos for insert to authenticated
  with check (privado.es_autor());
create policy "cambiar regalos" on public.regalos for update to authenticated
  using (privado.es_autor()) with check (privado.es_autor());
create policy "borrar regalos" on public.regalos for delete to authenticated
  using (privado.es_autor());

create policy "autor gestiona secretos" on public.regalo_secretos for all to authenticated
  using (privado.es_autor()) with check (privado.es_autor());
create policy "ver secreto abierto" on public.regalo_secretos for select to authenticated
  using (privado.es_miembro() and exists (
    select 1 from public.regalos r where r.id = regalo_id and r.abierto_en is not null));

-- Única forma que tiene la pareja de abrir un regalo: se comprueba en el servidor
create function public.abrir_regalo(p_id uuid, p_codigo text default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  r public.regalos;
  c text;
begin
  if not privado.es_miembro() then return false; end if;
  select * into r from public.regalos where id = p_id;
  if not found then return false; end if;
  if r.metodo = 'fecha' and (now() at time zone 'Europe/Madrid')::date < r.fecha then
    return false;
  end if;
  if r.metodo = 'codigo' then
    select codigo into c from public.regalo_secretos where regalo_id = p_id;
    if c is null or lower(trim(c)) is distinct from lower(trim(p_codigo)) then return false; end if;
  end if;
  update public.regalos set abierto_en = coalesce(abierto_en, now()) where id = p_id;
  return true;
end $$;

revoke execute on function public.abrir_regalo(uuid, text) from public, anon;
grant execute on function public.abrir_regalo(uuid, text) to authenticated;

-- Para que los cambios aparezcan al momento en el otro celular
alter publication supabase_realtime add table public.eventos, public.planes, public.regalos;
