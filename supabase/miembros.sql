-- Ejecutar DESPUÉS de crear los dos usuarios en Authentication > Users.
-- Cambia los dos correos por los vuestros.
insert into public.miembros (user_id, rol)
select id, case lower(email) when lower('TU_CORREO@ejemplo.com') then 'autor' else 'pareja' end
from auth.users
where lower(email) in (lower('TU_CORREO@ejemplo.com'), lower('SU_CORREO@ejemplo.com'));

-- Debe devolver dos filas: autor y pareja
select u.email, m.rol from public.miembros m join auth.users u on u.id = m.user_id;
