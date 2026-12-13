-- PRUEBA CON OTRO CELULAR, ANTES DE DÁRSELA A ELLA
-- Deja crear una cuenta "de ella" con un mail de prueba, para probar todo con dos celulares.
-- Cuando termines, corré 2-limpiar-prueba.sql: borra la cuenta de prueba y todo lo que se hizo
-- durante la prueba, vuelve a cerrar lo que se abrió y deja el mail de ella como estaba.
--
-- 1. Cambiá el mail de la línea marcada por uno tuyo de prueba (que NO sea el de tu cuenta).
-- 2. Pegalo en Supabase > SQL Editor y tocá Run.
do $$
declare
  v_mail_de_prueba text := 'CAMBIAME@ejemplo.com';   -- ← poné acá el mail de prueba
begin
  if v_mail_de_prueba ilike 'CAMBIAME%' or v_mail_de_prueba not like '%@%' then
    raise exception 'Primero cambiá el mail de prueba (la línea marcada con la flecha).';
  end if;
  if exists (select 1 from public.miembros where rol = 'pareja') then
    raise exception 'Ya hay una cuenta de ella creada: esta prueba es solo para antes de que se registre.';
  end if;
  -- Se guarda cómo estaba todo (si corrés esto dos veces, no lo pisa)
  insert into privado.ajustes (clave, valor)
    select 'prueba_mail_real', coalesce((select valor from privado.ajustes where clave = 'mail_de_ella'), '')
    on conflict (clave) do nothing;
  insert into privado.ajustes (clave, valor) values ('prueba_desde', now()::text) on conflict (clave) do nothing;
  insert into privado.ajustes (clave, valor)
    select 'prueba_cartel', coalesce((select valor::text from public.configuracion where clave = 'cartel'), '')
    on conflict (clave) do nothing;
  update privado.ajustes set valor = lower(trim(v_mail_de_prueba)) where clave = 'mail_de_ella';
  raise notice 'Listo: ya se puede crear la cuenta de prueba con %', lower(trim(v_mail_de_prueba));
end $$;
