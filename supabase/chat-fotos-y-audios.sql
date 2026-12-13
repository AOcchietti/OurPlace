-- Fotos y audios en el chat. Las fotos que se mandan quedan guardadas en la galería
-- (y en el álbum "Fotos del chat").
-- Pegalo en Supabase > SQL Editor y tocá Run DESPUÉS de chat.sql. Se puede ejecutar más de una vez.

-- ============ Mensajes con foto o audio ============
alter table public.mensajes add column if not exists foto uuid references public.fotos (id) on delete set null;
alter table public.mensajes add column if not exists audio text check (audio ~ '^chat/[a-z0-9-]+\.(webm|ogg|m4a)$');
alter table public.mensajes alter column texto set default '';
-- Ahora el texto puede venir vacío si hay foto o audio (eso lo revisa validar_mensaje)
alter table public.mensajes drop constraint if exists mensajes_texto_check;
alter table public.mensajes drop constraint if exists mensajes_largo_check;
alter table public.mensajes add constraint mensajes_largo_check check (char_length(texto) <= 2000);
grant insert (texto, audio) on public.mensajes to authenticated;   -- la foto entra solo con mandar_foto

create or replace function privado.validar_mensaje() returns trigger
language plpgsql set search_path = '' as $$
begin
  if char_length(trim(new.texto)) = 0 and new.foto is null and new.audio is null then
    raise exception 'El mensaje está vacío.' using errcode = '23514';
  end if;
  return new;
end $$;
drop trigger if exists validar on public.mensajes;
create trigger validar before insert on public.mensajes for each row execute function privado.validar_mensaje();

-- Álbum fijo para las fotos del chat (si lo borran, las fotos siguen en la galería igual)
insert into public.albumes (id, nombre, creado_por)
values ('00000000-0000-4000-8000-00000000c4a7', 'Fotos del chat', 'autor')
on conflict (id) do nothing;

-- Mandar una foto por el chat: la guarda en la galería, en el álbum del chat y manda el mensaje.
-- Los archivos se suben antes a la carpeta "fotos" (igual que en la galería).
create or replace function public.mandar_foto(p_ruta text, p_mini text, p_texto text default '') returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_foto uuid;
begin
  if privado.mi_rol() is null then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if p_ruta !~ '^[0-9]+-[a-z0-9]+\.jpg$' or p_mini !~ '^[0-9]+-[a-z0-9]+-mini\.jpg$'
     or not exists (select 1 from storage.objects where bucket_id = 'fotos' and name = p_ruta)
     or not exists (select 1 from storage.objects where bucket_id = 'fotos' and name = p_mini) then
    raise exception 'No se encontró la foto.' using errcode = '22023';
  end if;
  -- Que la galería no mande su propio aviso: ya llega el del mensaje
  perform set_config('rincon.foto_del_chat', 'si', true);
  insert into public.fotos (ruta, mini) values (p_ruta, p_mini) returning id into v_foto;
  perform set_config('rincon.foto_del_chat', '', true);
  insert into public.album_fotos (album_id, foto_id)
    select id, v_foto from public.albumes where id = '00000000-0000-4000-8000-00000000c4a7'
    on conflict do nothing;
  insert into public.mensajes (texto, foto) values (left(coalesce(p_texto, ''), 2000), v_foto);
  return v_foto;
end $$;
revoke execute on function public.mandar_foto(text, text, text) from public, anon;
grant execute on function public.mandar_foto(text, text, text) to authenticated;

-- Igual que antes, pero sin aviso cuando la foto viene del chat
create or replace function privado.aviso_foto() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_para text := privado.otro_rol();
begin
  if current_setting('rincon.foto_del_chat', true) = 'si' then
    return null;
  end if;
  if v_para is null or not exists (select 1 from public.miembros where rol = v_para) then
    return null;
  end if;
  -- Si sube varias seguidas, llega un solo aviso que va sumando
  update public.avisos
    set titulo = '📸 Fotos nuevas', cantidad = cantidad + 1,
        cuerpo = format('Subió %s fotos nuevas. Spoiler: salen lindos.', cantidad + 1), creado_en = now(), enviado_en = null
    where clave = 'fotos' and para = v_para and leido_en is null;
  if not found then
    perform privado.avisar(v_para, 'foto', '📸 Foto nueva',
      privado.al_azar(array['Hay una foto nueva en la galería. Spoiler: salen lindos.', 'Subió una foto. Andá a mirarla, que vale la pena.']),
      '/galeria', 'fotos');
  end if;
  return null;
end $$;

-- La notificación del mensaje dice "📷 Foto" o "🎤 Audio" cuando corresponde
create or replace function privado.aviso_mensaje() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_para text := case new.de when 'autor' then 'pareja' else 'autor' end;
  v_nombre text := coalesce((select nombre from public.perfiles where rol = new.de), 'Mensaje nuevo');
  v_texto text := left(case
    when new.foto is not null then '📷 Foto' || case when trim(new.texto) <> '' then ': ' || new.texto else '' end
    when new.audio is not null then '🎤 Audio' || case when trim(new.texto) <> '' then ': ' || new.texto else '' end
    else new.texto end, 140);
begin
  if not exists (select 1 from public.miembros where rol = v_para) then
    return null;
  end if;
  -- Si lo está viendo en este momento, no hace falta notificar
  if exists (select 1 from public.chat_lecturas where rol = v_para and mirando_hasta > now()) then
    return null;
  end if;
  update public.avisos
    set titulo = format('💬 %s (%s mensajes)', v_nombre, cantidad + 1), cuerpo = v_texto,
        cantidad = cantidad + 1, creado_en = now(), enviado_en = null
    where clave = 'chat' and para = v_para and leido_en is null;
  if not found then
    perform privado.avisar(v_para, 'mensaje', '💬 ' || v_nombre, v_texto, '/chat', 'chat');
  end if;
  return null;
end $$;

-- ============ Audios del chat (en la carpeta "audios", subcarpeta chat/) ============
-- Los de las cartas los sube solo el autor; los del chat, cualquiera de los dos.
drop policy if exists "subir audios del chat" on storage.objects;
drop policy if exists "borrar audios del chat" on storage.objects;
create policy "subir audios del chat" on storage.objects for insert to authenticated
  with check (bucket_id = 'audios' and name like 'chat/%' and privado.es_miembro());
create policy "borrar audios del chat" on storage.objects for delete to authenticated
  using (bucket_id = 'audios' and name like 'chat/%' and privado.es_miembro());

-- ============ Arreglo: notificación de la pregunta del día ============
-- Si uno de los dos abría la app justo a la hora de la pregunta, el aviso quedaba en el buzón
-- pero al celular del otro no le llegaba. Ahora el reloj de cada 5 minutos lo manda igual.
-- (Es la misma función que está en juegos-y-pregunta-del-dia.sql.)
create or replace function privado.pregunta_del_dia() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_url text := nullif(trim((select valor from privado.ajustes where clave = 'url_proyecto')), '');
  v_nuevas int;
begin
  perform privado.preparar_dia(privado.hoy());
  v_nuevas := privado.avisar_preguntas();
  -- También si la app ya dejó el aviso (alguien la abrió justo a esa hora) y todavía no salió al celular
  if (v_nuevas > 0 or exists (select 1 from public.avisos where tipo = 'pregunta' and enviado_en is null and creado_en > now() - interval '1 day'))
     and v_url is not null then
    perform net.http_post(url := rtrim(v_url, '/') || '/functions/v1/enviar-aviso', body := '{}'::jsonb);
  end if;
end $$;
revoke execute on function privado.pregunta_del_dia() from public;
