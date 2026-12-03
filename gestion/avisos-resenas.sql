-- =====================================================================
-- Aviso cada vez que alguien deja una reseña en la web
-- Pega este archivo en Supabase → SQL Editor → Run (también va dentro de supabase.sql).
-- Se puede ejecutar más de una vez sin perder datos.
--
-- Los datos del aviso (email, claves…) se rellenan desde /gestion/ → Reseñas → «Avisos».
-- Solo los administradores pueden verlos o cambiarlos.
-- =====================================================================

create extension if not exists pg_net;

create table if not exists public.notify_settings (
  id int primary key default 1 check (id = 1),
  email_to text not null default '',
  resend_key text not null default '',
  wa_phone text not null default '',
  wa_key text not null default '',
  tg_token text not null default '',
  tg_chat text not null default ''
);
insert into public.notify_settings (id) values (1) on conflict do nothing;

alter table public.notify_settings enable row level security;
drop policy if exists solo_admin on public.notify_settings;
create policy solo_admin on public.notify_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
revoke all on public.notify_settings from anon;
grant select, update on public.notify_settings to authenticated;

-- Envía el aviso por cada canal que esté rellenado. Nunca bloquea el envío de la reseña.
create or replace function public.notify_review(p_name text, p_stars int, p_body text, p_test boolean default false)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare
  c public.notify_settings;
  stars text := repeat('★', p_stars) || repeat('☆', 5 - p_stars);
  title text := case when p_test then 'Prueba de aviso de reseñas' else 'Nueva reseña en la web: ' || p_name end;
  txt text := title || E'\n' || stars || E'\n«' || p_body || E'»\n\nAcéptala o recházala en tu panel de gestión.';
  safe_body text := replace(replace(replace(p_body, '&', '&amp;'), '<', '&lt;'), '>', '&gt;');
  safe_name text := replace(replace(replace(p_name, '&', '&amp;'), '<', '&lt;'), '>', '&gt;');
begin
  select * into c from public.notify_settings where id = 1;
  if not found then return; end if;
  begin
    if c.email_to <> '' and c.resend_key <> '' then
      perform net.http_post(
        url := 'https://api.resend.com/emails',
        headers := jsonb_build_object('Authorization', 'Bearer ' || c.resend_key, 'Content-Type', 'application/json'),
        body := jsonb_build_object(
          'from', 'Web Escuela Roberto Carballo <onboarding@resend.dev>',
          'to', jsonb_build_array(c.email_to),
          'subject', title,
          'html', '<p style="font:16px sans-serif"><b>' || safe_name || '</b><br><span style="color:#e0a400;font-size:20px">' || stars ||
                  '</span></p><p style="font:16px sans-serif">«' || safe_body || '»</p><p style="font:14px sans-serif;color:#666">Acéptala o recházala en tu panel de gestión.</p>'));
    end if;
    if c.wa_phone <> '' and c.wa_key <> '' then
      perform net.http_get(
        url := 'https://api.callmebot.com/whatsapp.php',
        params := jsonb_build_object('phone', c.wa_phone, 'apikey', c.wa_key, 'text', txt));
    end if;
    if c.tg_token <> '' and c.tg_chat <> '' then
      perform net.http_post(
        url := 'https://api.telegram.org/bot' || c.tg_token || '/sendMessage',
        headers := jsonb_build_object('Content-Type', 'application/json'),
        body := jsonb_build_object('chat_id', c.tg_chat, 'text', txt));
    end if;
  exception when others then
    raise warning 'Aviso de reseña no enviado: %', sqlerrm;
  end;
end $$;
revoke all on function public.notify_review(text, int, text, boolean) from public, anon, authenticated;

create or replace function public.reviews_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.notify_review(new.name, new.stars, new.body, false);
  return new;
end $$;
drop trigger if exists aviso_resena on public.reviews;
create trigger aviso_resena after insert on public.reviews for each row execute function public.reviews_after_insert();

-- Botón «Enviar aviso de prueba» del panel (solo administradores).
create or replace function public.notify_test() returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  perform public.notify_review('Prueba', 5, 'Así te llegará cada reseña nueva.', true);
  return true;
end $$;
revoke all on function public.notify_test() from public, anon;
grant execute on function public.notify_test() to authenticated;

notify pgrst, 'reload schema';
