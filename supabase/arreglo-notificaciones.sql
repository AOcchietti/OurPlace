-- Arreglo de las notificaciones fuera de la app.
-- La función enviar-aviso entra a la base con el rol de servicio (service_role). En algunos proyectos
-- de Supabase ese rol no tiene permiso sobre las tablas nuevas, y entonces no puede ver qué celulares
-- están anotados: las notificaciones no salen. Esto le da solo lo que necesita.
-- Pegalo en Supabase > SQL Editor > New query y tocá Run. Se puede ejecutar más de una vez.

grant usage on schema public to service_role;
grant select on public.miembros to service_role;                  -- saber de quién es la cuenta (prueba)
grant select, delete on public.suscripciones to service_role;     -- leer los celulares y borrar los que ya no existen
grant execute on function public.tomar_avisos_pendientes() to service_role;
grant execute on function public.claves_push() to service_role;
grant execute on function public.guardar_claves_push(text, text) to service_role;

-- Para ver que quedó bien (en Results)
select
  has_table_privilege('service_role', 'public.miembros', 'select')
    and has_table_privilege('service_role', 'public.suscripciones', 'select')
    and has_table_privilege('service_role', 'public.suscripciones', 'delete') as listo,
  (select count(*) from public.suscripciones) as celulares_anotados;
