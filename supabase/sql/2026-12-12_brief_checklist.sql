-- Wieczorna lista kontrolna: które pozycje są wymagane (przełączniki w Ustawieniach)
-- oraz znacznik przejrzenia poczty. Skrypt idempotentny. Uruchomić PRZED wdrożeniem
-- aplikacji – zapytania wybierają nowe kolumny wprost (lib/db/columns.ts).

begin;

-- 1. Wyłączone pozycje listy kontrolnej (klucze z lib/dailyBrief.ts). Pusta tablica = wszystkie wymagane.
alter table public.settings
  add column if not exists brief_checklist_off text[] not null default '{}'::text[];

-- 2. Dzień ostatniego otwarcia modułu Poczta. Pozycja „Poczta” odhacza się sama po wejściu w moduł;
--    nie przechowujemy niczego o treści wiadomości, tylko datę.
alter table public.settings
  add column if not exists mail_checked_on date;

-- Lista jest konfiguracją, nie danymi wrażliwymi, ale rozmiar ograniczamy, żeby kolumna
-- nie stała się workiem na dowolny tekst.
alter table public.settings
  drop constraint if exists settings_brief_checklist_off_len;
alter table public.settings
  add constraint settings_brief_checklist_off_len
  check (array_length(brief_checklist_off, 1) is null or array_length(brief_checklist_off, 1) <= 30);

commit;
