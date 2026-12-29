-- supabase/sql/2026-12-29_energy_mode_carried_routines.sql
-- Tryb energii (ustawienia i wybór na dany dzień) oraz przenoszenie rutyny na następny dzień.
-- Dodaje też brakującą politykę UPDATE na daily_overrides: bez niej ponowny zapis wyjątku rutyny
-- nie zmieniał żadnego wiersza i nie zwracał błędu. Skrypt idempotentny; uruchomić PRZED wdrożeniem kodu.

begin;

alter table public.settings
  add column if not exists energy_mode_enabled boolean not null default false,
  add column if not exists energy_profiles jsonb,
  add column if not exists energy_level text,
  add column if not exists energy_date date;

alter table public.settings drop constraint if exists settings_energy_level_check;
alter table public.settings
  add constraint settings_energy_level_check check (energy_level in ('low', 'medium', 'high'));

alter table public.daily_overrides
  add column if not exists carried_label text;

drop policy if exists daily_overrides_update_own on public.daily_overrides;
create policy daily_overrides_update_own on public.daily_overrides
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

commit;
