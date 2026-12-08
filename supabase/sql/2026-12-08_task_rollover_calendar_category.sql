-- Automatyczne przesuwanie niewykonanych zadań na kolejny dzień oraz kategoria
-- kalendarza zewnętrznego (wydarzenia z importu dostają kolor tej kategorii).
-- Skrypt idempotentny. Uruchomić PRZED wdrożeniem aplikacji – zapytania wybierają
-- nowe kolumny wprost (lib/db/columns.ts).

begin;

-- 1. Ustawienia: przełącznik przesuwania zaległych zadań (domyślnie włączony).
alter table public.settings
  add column if not exists task_rollover boolean not null default true;

-- 2. Kalendarze zewnętrzne: kategoria nadawana zaimportowanym wydarzeniom.
alter table public.connected_calendars
  add column if not exists category text;

-- Klient zmienia wyłącznie tę jedną kolumnę (grant kolumnowy niżej),
-- więc potrzebna jest polityka UPDATE na własnych wierszach.
drop policy if exists connected_calendars_update_own on public.connected_calendars;
create policy connected_calendars_update_own on public.connected_calendars
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Granty kolumnowe z 2026-12-02_token_tables_grants.sql – rozszerzenie o `category`.
-- Tokeny nadal poza listą: klient ich nie czyta i nie zapisuje.
grant select (
  id, user_id, provider, account_email, google_calendar_id, calendar_name, category, expires_at, sync_error, created_at
) on public.connected_calendars to authenticated;
grant insert (user_id, provider, account_email, google_calendar_id, calendar_name, category)
  on public.connected_calendars to authenticated;
grant update (category) on public.connected_calendars to authenticated;

commit;
