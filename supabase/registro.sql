-- Registro desde la app: como máximo dos cuentas.
-- La primera cuenta es la tuya (autor) y la segunda la de ella (pareja); el rol se pone solo.
-- Pegalo en Supabase > SQL Editor y tocá Run DESPUÉS de perfiles.sql.
-- Se puede ejecutar más de una vez sin problema.

create table if not exists privado.ajustes (
  clave text primary key,
  valor text not null default ''
);
insert into privado.ajustes (clave) values ('mail_de_ella') on conflict (clave) do nothing;

-- Se ejecuta cada vez que se crea una cuenta (desde la app o desde el panel de Supabase)
create or replace function privado.nuevo_miembro() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  rol_nuevo text;
  invitada text;
begin
  if not exists (select 1 from public.miembros where rol = 'autor') then
    rol_nuevo := 'autor';
  elsif not exists (select 1 from public.miembros where rol = 'pareja') then
    rol_nuevo := 'pareja';
  else
    raise exception 'Este rincón ya tiene a sus dos personas';
  end if;

  select valor into invitada from privado.ajustes where clave = 'mail_de_ella';
  if rol_nuevo = 'pareja' and trim(coalesce(invitada, '')) <> '' and lower(new.email) <> lower(trim(invitada)) then
    raise exception 'Ese mail no tiene invitación';
  end if;

  insert into public.miembros (user_id, rol) values (new.id, rol_nuevo);

  -- Si antes hubo pruebas con otra cuenta de ella, empieza de cero
  if rol_nuevo = 'pareja' then
    if to_regclass('public.perfiles') is not null then
      delete from public.perfiles where rol = 'pareja';
    end if;
    if to_regclass('public.records') is not null then
      delete from public.records where rol = 'pareja';
    end if;
    if to_regclass('public.cartas') is not null then
      update public.cartas set abierta_en = null where abierta_en is not null;
    end if;
    update public.regalos set abierto_en = null, entregado = false where abierto_en is not null or entregado;
  end if;
  return new;
end $$;

drop trigger if exists al_crear_cuenta on auth.users;
create trigger al_crear_cuenta after insert on auth.users
  for each row execute function privado.nuevo_miembro();

-- Para que la pantalla de entrada sepa si mostrar "Creá tu cuenta" (no da datos de nadie)
create or replace function public.estado_registro(p_mail text default null) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  invitada text;
begin
  if (select count(*) from public.miembros) >= 2 then
    return 'completo';
  end if;
  if p_mail is not null and exists (select 1 from public.miembros where rol = 'autor') then
    select valor into invitada from privado.ajustes where clave = 'mail_de_ella';
    if trim(coalesce(invitada, '')) <> '' and lower(trim(p_mail)) <> lower(trim(invitada)) then
      return 'no_invitada';
    end if;
  end if;
  return 'libre';
end $$;

revoke execute on function public.estado_registro(text) from public;
grant execute on function public.estado_registro(text) to anon, authenticated;

-- OPCIONAL (recomendado): para que solo ella pueda crear la segunda cuenta,
-- ejecutá esta línea aparte con su mail entre las comillas:
-- update privado.ajustes set valor = 'su-mail@ejemplo.com' where clave = 'mail_de_ella';
