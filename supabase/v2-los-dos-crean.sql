-- Versión 2: los dos pueden preparar regalos y cartas para el otro, y cambiar el cartel del inicio.
-- Pegalo entero en Supabase > SQL Editor > New query y tocá Run. Se puede ejecutar más de una vez.
-- No rompe la versión 1 de la app: todo lo que ya existe queda como preparado por vos.

-- ============ Quién preparó cada regalo y cada carta ============
-- "de" es el rol de quien lo creó; lo pone la base de datos sola (nadie crea en nombre del otro).
do $$
declare
  t text;
begin
  foreach t in array array['regalos', 'cartas'] loop
    execute format('alter table public.%I add column if not exists de text', t);
    execute format('update public.%I set de = ''autor'' where de is null', t);
    execute format('alter table public.%I alter column de set default privado.mi_rol()', t);
    execute format('alter table public.%I alter column de set not null', t);
    execute format('alter table public.%I drop constraint if exists %I', t, t || '_de_check');
    execute format('alter table public.%I add constraint %I check (de in (''autor'', ''pareja''))', t, t || '_de_check');
  end loop;
end $$;

-- ============ Regalos ============
drop policy if exists "crear regalos" on public.regalos;
drop policy if exists "cambiar regalos" on public.regalos;
drop policy if exists "borrar regalos" on public.regalos;
create policy "crear regalos" on public.regalos for insert to authenticated
  with check (privado.es_miembro() and de = privado.mi_rol());
create policy "cambiar regalos" on public.regalos for update to authenticated
  using (de = privado.mi_rol()) with check (de = privado.mi_rol());
create policy "borrar regalos" on public.regalos for delete to authenticated
  using (de = privado.mi_rol());

-- Lo de adentro lo ve y lo cambia quien lo preparó; el otro, recién cuando lo abre
create or replace function privado.preparo_regalo(p_regalo uuid) returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.regalos where id = p_regalo and de = privado.mi_rol()) $$;

drop policy if exists "autor gestiona secretos" on public.regalo_secretos;
drop policy if exists "quien lo prepara gestiona el secreto" on public.regalo_secretos;
create policy "quien lo prepara gestiona el secreto" on public.regalo_secretos for all to authenticated
  using (privado.preparo_regalo(regalo_id)) with check (privado.preparo_regalo(regalo_id));

-- Solo lo puede abrir a quien va dirigido (no quien lo preparó)
create or replace function public.abrir_regalo(p_id uuid, p_codigo text default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  r public.regalos;
  c text;
begin
  if not privado.es_miembro() then return false; end if;
  select * into r from public.regalos where id = p_id;
  if not found or r.de = privado.mi_rol() then return false; end if;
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

-- ============ Cartas "Abrime cuando…" ============
drop policy if exists "escribir cartas" on public.cartas;
drop policy if exists "cambiar cartas" on public.cartas;
drop policy if exists "borrar cartas" on public.cartas;
create policy "escribir cartas" on public.cartas for insert to authenticated
  with check (privado.es_miembro() and de = privado.mi_rol());
create policy "cambiar cartas" on public.cartas for update to authenticated
  using (de = privado.mi_rol()) with check (de = privado.mi_rol());
create policy "borrar cartas" on public.cartas for delete to authenticated
  using (de = privado.mi_rol());

-- La marca como abierta quien la recibe (quien la escribió no la marca al releerla)
create or replace function public.abrir_carta(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if privado.es_miembro() then
    update public.cartas set abierta_en = coalesce(abierta_en, now())
      where id = p_id and de is distinct from privado.mi_rol();
  end if;
end $$;
revoke execute on function public.abrir_carta(uuid) from public, anon;
grant execute on function public.abrir_carta(uuid) to authenticated;

-- Los audios de las cartas: ahora los sube cualquiera de los dos
drop policy if exists "subir audios" on storage.objects;
drop policy if exists "borrar audios" on storage.objects;
create policy "subir audios" on storage.objects for insert to authenticated
  with check (bucket_id = 'audios' and privado.es_miembro());
create policy "borrar audios" on storage.objects for delete to authenticated
  using (bucket_id = 'audios' and privado.es_miembro());

-- ============ El cartel del inicio: lo pueden cambiar los dos ============
drop policy if exists "crear ajustes" on public.configuracion;
drop policy if exists "cambiar ajustes" on public.configuracion;
create policy "crear ajustes" on public.configuracion for insert to authenticated with check (privado.es_miembro());
create policy "cambiar ajustes" on public.configuracion for update to authenticated
  using (privado.es_miembro()) with check (privado.es_miembro());

-- Para que las cartas nuevas aparezcan al momento en el otro celular
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'cartas') then
    alter publication supabase_realtime add table public.cartas;
  end if;
end $$;

-- Para ver que quedó bien (en Results)
select
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name in ('regalos', 'cartas') and column_name = 'de') = 2 as listo,
  (select count(*) from public.regalos where de = 'autor') as regalos_tuyos,
  (select count(*) from public.cartas where de = 'autor') as cartas_tuyas;
