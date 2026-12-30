-- Znaczniki planu dnia (woda, nawyki, wydatki, kroki, tętno, nastrój) stale rozwinięte; domyślnie żaden.
-- Skrypt idempotentny – można go uruchomić ponownie. Uruchomić PRZED wdrożeniem aplikacji
-- (zapytania ustawień wybierają nową kolumnę – lib/db/columns.ts).

begin;

alter table public.settings
  add column if not exists expanded_widgets text[] not null default '{}';

alter table public.settings drop constraint if exists settings_expanded_widgets_check;
alter table public.settings
  add constraint settings_expanded_widgets_check
  check (expanded_widgets <@ array['habits', 'water', 'spending', 'steps', 'heart', 'mood']::text[]);

commit;
