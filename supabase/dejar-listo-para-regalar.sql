-- DEJAR LA APP LISTA PARA REGALAR
-- Borra todo lo de las pruebas para que ella empiece de cero:
-- - Las cuentas que no son la tuya (la de prueba) y el perfil de "ella" de las pruebas.
-- - El chat (mensajes, fotos del chat), las notificaciones, las partidas y el podio,
--   las preguntas del día con sus respuestas y las estrellas que puso la cuenta de prueba.
-- - Si se había preparado una prueba con 1-preparar-prueba.sql, deja el mail de ella y el cartel como estaban.
-- NO toca lo que preparaste: regalos, cartas, planes, calendario, galería y álbumes
-- (y los regalos y cartas que se abrieron en las pruebas se vuelven a cerrar solos cuando ella se registra).
-- Pegalo en Supabase > SQL Editor y tocá Run. Fijate abajo el mensaje con el mail de ella.
do $$
declare
  v_mail_real text := (select valor from privado.ajustes where clave = 'prueba_mail_real');
  v_cartel text := (select valor from privado.ajustes where clave = 'prueba_cartel');
  v_mail text;
begin
  -- Si quedó una prueba a medias, el mail de ella y el cartel vuelven a como estaban
  if v_mail_real is not null then
    update privado.ajustes set valor = v_mail_real where clave = 'mail_de_ella';
  end if;
  if coalesce(v_cartel, '') <> '' then
    update public.configuracion set valor = v_cartel::jsonb where clave = 'cartel';
  end if;
  delete from privado.ajustes where clave in ('prueba_desde', 'prueba_mail_real', 'prueba_cartel');

  -- Por las dudas: si ella ya creó su cuenta, no se toca nada
  if exists (select 1 from public.miembros m join auth.users u on u.id = m.user_id
             where m.rol = 'pareja' and lower(u.email) = lower(trim((select valor from privado.ajustes where clave = 'mail_de_ella')))) then
    raise exception 'Ella ya creó su cuenta: este archivo es para antes de regalársela (borraría lo de ella). No se cambió nada.';
  end if;

  -- Cuentas de prueba (todas menos la tuya) y lo que era de "ella"
  delete from auth.users where id not in (select user_id from public.miembros where rol = 'autor');
  delete from public.miembros where rol = 'pareja';
  delete from public.perfiles where rol = 'pareja';
  delete from public.suscripciones where rol = 'pareja';
  delete from public.valoraciones where rol = 'pareja';

  -- Chat: primero las fotos que se mandaron por el chat (están en el álbum "Fotos del chat")
  delete from public.fotos where id in (
    select foto_id from public.album_fotos where album_id = '00000000-0000-4000-8000-00000000c4a7'
    union select foto from public.mensajes where foto is not null);
  delete from public.mensajes;
  delete from public.chat_lecturas;

  -- Notificaciones, juegos y preguntas
  delete from public.avisos;
  delete from public.partidas;
  delete from public.resultados;
  delete from public.records;
  delete from public.preguntas_del_dia;   -- con sus respuestas

  -- Todo cerrado otra vez
  update public.regalos set abierto_en = null, entregado = false where abierto_en is not null or entregado;
  update public.cartas set abierta_en = null where abierta_en is not null;

  v_mail := (select valor from privado.ajustes where clave = 'mail_de_ella');
  raise notice 'Listo para regalar. Ella se va a poder registrar con: %  (si no es su mail, cambialo antes de dárselo)', coalesce(nullif(v_mail, ''), '(cualquier mail: no hay ninguno guardado)');
end $$;

-- Cómo quedó: lo muestra abajo, en "Results" (el SQL Editor de Supabase no muestra los mensajes de arriba).
-- Tiene que dar: cuentas 1, quienes "autor", se_registra_con = el mail de ella, y el resto en 0.
select
  (select count(*) from auth.users) as cuentas,
  (select string_agg(rol, ', ') from public.miembros) as quienes,
  (select valor from privado.ajustes where clave = 'mail_de_ella') as se_registra_con,
  (select count(*) from public.mensajes) as mensajes,
  (select count(*) from public.avisos) as notificaciones,
  (select count(*) from public.partidas) + (select count(*) from public.resultados) as partidas,
  (select count(*) from public.preguntas_del_dia) as preguntas,
  (select count(*) from public.regalos where abierto_en is not null) as regalos_abiertos;
