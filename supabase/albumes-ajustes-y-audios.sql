-- Álbumes de fotos, ajustes compartidos (el cartel del contador) y audios en las cartas.
-- Pegalo en Supabase > SQL Editor y tocá Run DESPUÉS de podio-memory-y-tutifruti.sql.
-- Se puede ejecutar más de una vez (si Supabase avisa de operaciones "destructivas",
-- es por el cambio de las reglas de las cartas: confirmá tranquilo).

-- ============ Álbumes ============
create table if not exists public.albumes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(nombre) between 1 and 60),
  creado_por text not null default privado.mi_rol() check (creado_por in ('autor', 'pareja')),
  creado_en timestamptz not null default now()
);
-- Una foto puede estar en varios álbumes. Si se borra la foto o el álbum, se borra el vínculo.
create table if not exists public.album_fotos (
  album_id uuid not null references public.albumes (id) on delete cascade,
  foto_id uuid not null references public.fotos (id) on delete cascade,
  agregada_en timestamptz not null default now(),
  primary key (album_id, foto_id)
);

alter table public.albumes enable row level security;
alter table public.album_fotos enable row level security;
revoke all on public.albumes, public.album_fotos from anon, authenticated;
grant select, insert, update, delete on public.albumes, public.album_fotos to authenticated;
drop policy if exists "los dos" on public.albumes;
drop policy if exists "los dos" on public.album_fotos;
create policy "los dos" on public.albumes for all to authenticated
  using (privado.es_miembro()) with check (privado.es_miembro());
create policy "los dos" on public.album_fotos for all to authenticated
  using (privado.es_miembro()) with check (privado.es_miembro());

create or replace function privado.aviso_album() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.avisar(privado.otro_rol(), 'foto', '📁 Álbum nuevo', format('Armó el álbum «%s». Pasá a verlo.', new.nombre), '/galeria');
  return null;
end $$;
drop trigger if exists aviso_album on public.albumes;
create trigger aviso_album after insert on public.albumes for each row execute function privado.aviso_album();

-- ============ Ajustes compartidos (los ven los dos, los cambia el autor) ============
create table if not exists public.configuracion (
  clave text primary key check (clave in ('cartel')),
  valor jsonb not null,
  actualizado_en timestamptz not null default now()
);
alter table public.configuracion enable row level security;
revoke all on public.configuracion from anon, authenticated;
grant select, insert, update on public.configuracion to authenticated;
drop policy if exists "ver ajustes" on public.configuracion;
drop policy if exists "crear ajustes" on public.configuracion;
drop policy if exists "cambiar ajustes" on public.configuracion;
create policy "ver ajustes" on public.configuracion for select to authenticated using (privado.es_miembro());
create policy "crear ajustes" on public.configuracion for insert to authenticated with check (privado.es_autor());
create policy "cambiar ajustes" on public.configuracion for update to authenticated using (privado.es_autor()) with check (privado.es_autor());

insert into public.configuracion (clave, valor)
values ('cartel', '{"texto": "Navidad", "fecha": "2026-12-25", "mostrar": true}')
on conflict (clave) do nothing;

-- ============ Audios en las cartas ============
alter table public.cartas add column if not exists audio text;
-- Una carta puede ser solo un audio
alter table public.cartas drop constraint if exists cartas_contenido_check;
alter table public.cartas add constraint cartas_contenido_check check (char_length(contenido) <= 5000);
alter table public.cartas drop constraint if exists cartas_algo_check;
alter table public.cartas add constraint cartas_algo_check check (char_length(contenido) > 0 or audio is not null);

-- Carpeta privada para los audios: hasta 10 MB cada uno (5 minutos de voz ocupan menos de 2 MB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('audios', 'audios', false, 10485760, array['audio/mp4', 'audio/aac', 'audio/x-m4a', 'audio/mpeg', 'audio/webm', 'audio/ogg', 'audio/wav'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "escuchar audios" on storage.objects;
drop policy if exists "subir audios" on storage.objects;
drop policy if exists "borrar audios" on storage.objects;
create policy "escuchar audios" on storage.objects for select to authenticated
  using (bucket_id = 'audios' and privado.es_miembro());
create policy "subir audios" on storage.objects for insert to authenticated
  with check (bucket_id = 'audios' and privado.es_autor());
create policy "borrar audios" on storage.objects for delete to authenticated
  using (bucket_id = 'audios' and privado.es_autor());

-- ============ Cambios al momento en el otro celular ============
do $$
declare
  t text;
begin
  foreach t in array array['albumes', 'album_fotos', 'configuracion'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
