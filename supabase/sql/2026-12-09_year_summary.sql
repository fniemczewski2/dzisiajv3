-- Podsumowanie roku: długość trasy przejazdu (moduł Pociągi) i wybór kategorii, których wydatki mają
-- być wypisane w raporcie (moduł Finanse).
--
-- distance_km zapisuje bilet albo użytkownik. Przejazd bez tej liczby dostaje w podsumowaniu odległość
-- z innego przejazdu tej samej relacji (lib/yearSummary/trains.ts) – w bazie zostaje pusty.
--
-- Skrypt idempotentny.

begin;

alter table public.user_trains
  add column if not exists distance_km integer;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'user_trains_distance_km_check') then
    alter table public.user_trains
      add constraint user_trains_distance_km_check check (distance_km is null or distance_km between 1 and 5000);
  end if;
end $$;

alter table public.settings
  add column if not exists year_report_categories text[];

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'settings_year_report_categories_check') then
    alter table public.settings
      add constraint settings_year_report_categories_check check (
        year_report_categories is null or coalesce(array_length(year_report_categories, 1), 0) <= 20
      );
  end if;
end $$;

commit;
