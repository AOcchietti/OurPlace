-- Arreglo de las notificaciones fuera de la app.
-- La función enviar-aviso entra a la base con el rol de servicio (service_role). En algunos proyectos
-- de Supabase ese rol no tiene permiso sobre las tablas nuevas, y entonces no puede ver qué celulares
-- están anotados: las notificaciones no salen. Esto le da solo lo que necesita.
-- También crea lo que la función usa para guardar sus claves, por si falta en la base.
-- Pegalo en Supabase > SQL Editor > New query y tocá Run. Se puede ejecutar más de una vez.

-- ============ Claves de las notificaciones (por si no estaban) ============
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

-- ============ Permisos de la función ============
grant usage on schema public to service_role;
grant select on public.miembros to service_role;                  -- saber de quién es la cuenta (prueba)
grant select, delete on public.suscripciones to service_role;     -- leer los celulares y borrar los que ya no existen
do $$
begin
  if to_regprocedure('public.tomar_avisos_pendientes()') is not null then
    grant execute on function public.tomar_avisos_pendientes() to service_role;
  end if;
end $$;

-- Para ver que quedó bien (en Results)
select
  has_table_privilege('service_role', 'public.miembros', 'select')
    and has_table_privilege('service_role', 'public.suscripciones', 'select')
    and has_table_privilege('service_role', 'public.suscripciones', 'delete')
    and to_regprocedure('public.tomar_avisos_pendientes()') is not null as listo,
  (select count(*) from public.suscripciones) as celulares_anotados;
