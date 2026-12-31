-- Rachunki cykliczne: miesiące (yyyy-MM) oznaczone ręcznie jako opłacone, bez powiązanej transakcji.
-- Skrypt idempotentny – można go uruchomić ponownie. Uruchomić PRZED wdrożeniem aplikacji i Edge Functions
-- (zapytania o rachunki wybierają nową kolumnę – lib/db/columns.ts, supabase/functions/_shared/columns.ts).

begin;

alter table public.recurring_bills
  add column if not exists paid_months text[] not null default '{}';

commit;
