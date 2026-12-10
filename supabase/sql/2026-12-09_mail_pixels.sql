-- Piksel śledzący otwarcie wysłanej wiadomości + usunięcie ustawienia po module „Powiadomienia ePUAP
-- i e-Doręczeń” (moduł wycofany razem z /api/letters/scan).
--
-- Zakres danych: token, temat, adres odbiorcy i liczniki otwarć. Świadomie nie zapisujemy adresu IP
-- ani nagłówka User-Agent odbiorcy – do pokazania „otwarto / nie otwarto” nie są potrzebne, a byłyby
-- danymi osobowymi odbiorcy przetwarzanymi bez jego wiedzy (minimalizacja, art. 5 ust. 1 lit. c RODO).
--
-- Skrypt idempotentny.

begin;

alter table public.settings drop column if exists letter_mail_accounts;

create table if not exists public.mail_pixels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  token text not null unique,
  subject text not null,
  recipient text not null,
  opens integer not null default 0,
  first_open_at timestamptz,
  last_open_at timestamptz,
  created_at timestamptz not null default now(),
  constraint mail_pixels_text_lengths check (
    length(token) between 20 and 100 and length(subject) <= 200 and length(recipient) <= 320
  )
);

create index if not exists mail_pixels_user_created_idx on public.mail_pixels (user_id, created_at desc);

alter table public.mail_pixels enable row level security;

-- Wiersz zakłada serwer (klucz service_role przy wysyłce), licznik też podbija serwer.
-- Przeglądarka ma tylko czytać swoje wiersze i móc je usunąć.
drop policy if exists mail_pixels_select_own on public.mail_pixels;
create policy mail_pixels_select_own on public.mail_pixels
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists mail_pixels_delete_own on public.mail_pixels;
create policy mail_pixels_delete_own on public.mail_pixels
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.mail_pixels from authenticated;
grant select (id, user_id, token, subject, recipient, opens, first_open_at, last_open_at, created_at)
  on public.mail_pixels to authenticated;
grant delete on public.mail_pixels to authenticated;

-- Podbicie licznika jednym zapytaniem (endpoint piksela działa z kluczem service_role).
create or replace function public.mail_pixel_opened(p_token text)
returns void
language sql
security definer
set search_path = public
as $$
  update public.mail_pixels
  set opens = opens + 1,
      first_open_at = coalesce(first_open_at, now()),
      last_open_at = now()
  where token = p_token;
$$;

revoke all on function public.mail_pixel_opened(text) from public, anon, authenticated;

commit;
