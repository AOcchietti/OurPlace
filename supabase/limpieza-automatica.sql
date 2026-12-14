-- Limpieza automática, todas las noches:
-- - Borra las notificaciones (avisos) de más de una semana, leídas o no.
-- - Borra las preguntas del día de más de una semana que no respondieron los dos.
--   Las que respondieron los dos quedan en el historial (ocupan casi nada: un año entero
--   son unos pocos cientos de KB).
-- Pegalo en Supabase > SQL Editor y tocá Run. Se puede ejecutar más de una vez.
create or replace function privado.limpiar_viejos() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.avisos where creado_en < now() - interval '7 days';
  delete from public.preguntas_del_dia p
    where p.fecha < privado.hoy() - 7
      and (select count(*) from public.respuestas r where r.fecha = p.fecha) < 2;   -- sus respuestas se van con ella
end $$;
revoke execute on function privado.limpiar_viejos() from public, anon, authenticated;

-- Todas las noches a las 5 y pico (hora de España)
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    perform cron.schedule('limpiar-viejos', '37 4 * * *', 'select privado.limpiar_viejos()');
  else
    raise notice 'No está activado pg_cron: la limpieza no va a correr sola (ver README).';
  end if;
end $$;

-- Y una primera limpieza ahora
select privado.limpiar_viejos();
