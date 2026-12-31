-- Zadania bez godziny nad planem dnia (ustawienie „Pokazuj zadania poza planem dnia”); domyślnie wyłączone.
-- Skrypt idempotentny – można go uruchomić ponownie. Uruchomić PRZED wdrożeniem aplikacji
-- (zapytania ustawień wybierają nową kolumnę – lib/db/columns.ts).

begin;

alter table public.settings
  add column if not exists show_unscheduled_tasks boolean not null default false;

commit;
