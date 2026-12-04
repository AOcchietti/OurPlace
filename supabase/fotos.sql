-- Fotos. Pégalo en Supabase > SQL Editor y pulsa Run DESPUÉS de esquema.sql (una sola vez).

create table public.fotos (
  id uuid primary key default gen_random_uuid(),
  ruta text not null unique,   -- foto grande
  mini text not null unique,   -- miniatura
  creado_en timestamptz not null default now()
);

alter table public.fotos enable row level security;
revoke all on public.fotos from anon, authenticated;
grant select, insert, delete on public.fotos to authenticated;
create policy "los dos" on public.fotos for all to authenticated
  using (privado.es_miembro()) with check (privado.es_miembro());

-- Carpeta privada para los archivos: solo JPEG de hasta 5 MB
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 5242880, array['image/jpeg']);

create policy "ver nuestras fotos" on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and privado.es_miembro());
create policy "subir nuestras fotos" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and privado.es_miembro());
create policy "borrar nuestras fotos" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and privado.es_miembro());

alter publication supabase_realtime add table public.fotos;
