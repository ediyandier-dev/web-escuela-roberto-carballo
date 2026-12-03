-- Quita los avisos externos de reseñas (email/WhatsApp/Telegram).
-- Las reseñas nuevas solo se ven en el panel de gestión, con el punto rojo.
drop trigger if exists aviso_resena on public.reviews;
drop function if exists public.reviews_after_insert(), public.notify_test(), public.notify_review(text, int, text, boolean);
drop table if exists public.notify_settings;
notify pgrst, 'reload schema';
