-- DESPUÉS DE LA PRUEBA: deja todo como antes de 1-preparar-prueba.sql
-- - Borra la cuenta de prueba y su perfil.
-- - Borra lo que se hizo durante la prueba: chat, avisos, partidas, podio, preguntas, regalos y cartas
--   nuevos, fotos y álbumes nuevos, planes de la ruleta y estrellas que puso ella.
-- - Lo que ya tenías preparado queda, y si en la prueba se abrió algún regalo o carta, vuelve a estar cerrado.
-- - El cartel del contador y el mail de ella quedan como estaban.
-- Pegalo en Supabase > SQL Editor y tocá Run. (Antes, si querés, borrá desde la app las fotos de prueba:
-- así también se borran los archivos. Si no, quedan unos archivos sueltos que no molestan.)
do $$
declare
  v_desde timestamptz := (select valor::timestamptz from privado.ajustes where clave = 'prueba_desde');
  v_dia date;
  v_cartel text := (select valor from privado.ajustes where clave = 'prueba_cartel');
begin
  if v_desde is null then
    raise exception 'No hay ninguna prueba preparada (no se corrió 1-preparar-prueba.sql, o ya se limpió).';
  end if;
  v_dia := (v_desde at time zone 'Europe/Madrid')::date;

  -- La cuenta de prueba (al borrarla se va también su lugar como "pareja")
  delete from auth.users where id in (select user_id from public.miembros where rol = 'pareja');
  delete from public.perfiles where rol = 'pareja';
  delete from public.suscripciones where rol = 'pareja';
  delete from public.valoraciones where rol = 'pareja';
  delete from public.records where rol = 'pareja' or creado_en >= v_desde;

  -- Lo que se hizo durante la prueba
  delete from public.mensajes where creado_en >= v_desde;
  delete from public.chat_lecturas;
  delete from public.avisos where para = 'pareja' or creado_en >= v_desde;
  delete from public.partidas where creado_en >= v_desde;
  delete from public.resultados where creado_en >= v_desde;
  delete from public.preguntas_del_dia where fecha >= v_dia - 1;   -- sus respuestas se borran solas
  delete from public.regalos where creado_en >= v_desde;           -- y lo que tenían adentro
  delete from public.cartas where creado_en >= v_desde;
  delete from public.album_fotos where agregada_en >= v_desde;
  delete from public.albumes where creado_en >= v_desde and id <> '00000000-0000-4000-8000-00000000c4a7';
  delete from public.fotos where creado_en >= v_desde;
  delete from public.planes where creado_en >= v_desde;

  -- Lo que ya estaba preparado y se abrió en la prueba, vuelve a quedar cerrado
  update public.regalos set abierto_en = null where abierto_en >= v_desde;
  update public.cartas set abierta_en = null where abierta_en >= v_desde;

  -- El cartel y el mail de ella, como estaban
  if coalesce(v_cartel, '') <> '' then
    update public.configuracion set valor = v_cartel::jsonb where clave = 'cartel';
  end if;
  update privado.ajustes set valor = (select valor from privado.ajustes where clave = 'prueba_mail_real') where clave = 'mail_de_ella';
  delete from privado.ajustes where clave in ('prueba_desde', 'prueba_mail_real', 'prueba_cartel');
  raise notice 'Listo: la prueba quedó borrada y todo está como antes.';
end $$;
