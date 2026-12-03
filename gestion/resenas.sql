-- =====================================================================
-- Reseñas de la web con aprobación previa
-- Pega este archivo en Supabase → SQL Editor → Run (también va dentro de supabase.sql).
-- Se puede ejecutar más de una vez sin perder datos.
--
--  · Cualquiera puede ENVIAR una reseña desde la web (función submit_review): entra como "pendiente".
--  · La web solo puede LEER las aprobadas (función public_reviews).
--  · Solo los administradores ven todas y las aceptan o rechazan desde /gestion/.
-- =====================================================================

create table if not exists public.reviews (
  id bigserial primary key,
  name text not null check (char_length(name) between 2 and 60),
  stars int not null check (stars between 1 and 5),
  body text not null check (char_length(body) between 10 and 600),
  status text not null default 'pendiente' check (status in ('pendiente', 'aprobada', 'rechazada')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

alter table public.reviews enable row level security;
drop policy if exists solo_admin on public.reviews;
create policy solo_admin on public.reviews for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
revoke all on public.reviews from anon;
grant select, update, delete on public.reviews to authenticated;

-- Enviar una reseña (público). p_web es un campo trampa para robots: una persona lo deja vacío.
create or replace function public.submit_review(p_name text, p_stars int, p_body text, p_web text default '')
returns boolean language plpgsql security definer set search_path = public as $$
declare n text := btrim(coalesce(p_name, '')); b text := btrim(coalesce(p_body, ''));
begin
  if coalesce(p_web, '') <> '' then return true; end if;
  if char_length(n) < 2 or char_length(n) > 60 then raise exception 'Escribe tu nombre (2 a 60 letras).'; end if;
  if p_stars is null or p_stars < 1 or p_stars > 5 then raise exception 'Elige de 1 a 5 estrellas.'; end if;
  if char_length(b) < 10 or char_length(b) > 600 then raise exception 'La reseña debe tener entre 10 y 600 caracteres.'; end if;
  if (select count(*) from public.reviews where created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Ahora mismo hay demasiadas reseñas. Prueba otra vez en un rato.';
  end if;
  insert into public.reviews (name, stars, body) values (n, p_stars, b);
  return true;
end $$;

-- Reseñas aprobadas (público): solo nombre, estrellas y texto.
create or replace function public.public_reviews()
returns table (name text, stars int, body text)
language sql stable security definer set search_path = public as $$
  select r.name, r.stars, r.body from public.reviews r
  where r.status = 'aprobada'
  order by coalesce(r.reviewed_at, r.created_at) desc
  limit 30;
$$;

revoke all on function public.submit_review(text, int, text, text), public.public_reviews() from public;
grant execute on function public.submit_review(text, int, text, text), public.public_reviews() to anon, authenticated;

-- Que la web vea las funciones nuevas al momento
notify pgrst, 'reload schema';
