-- supabase/sql/2026-12-15_currency.sql
-- Waluta wpisów finansowych. Kwota zostaje w walucie operacji (amount + currency), a obok niej zapisujemy
-- równowartość w złotych (amount_pln) – to ona wchodzi do limitów kategorii, budżetu i prognoz, bo sumowanie
-- kwot w dwóch walutach nie ma sensu. Przelicznik to kurs średni NBP (tabela A) z dnia operacji.

-- 1. Transakcje.
alter table public.transactions
  add column if not exists currency text not null default 'PLN';
alter table public.transactions
  add column if not exists amount_pln numeric;

-- Wiersze sprzed migracji były w złotych, więc równowartość jest równa kwocie.
update public.transactions set amount_pln = amount where amount_pln is null;

alter table public.transactions
  alter column amount_pln set default 0;
alter table public.transactions
  alter column amount_pln set not null;

alter table public.transactions
  drop constraint if exists transactions_currency_check;
alter table public.transactions
  add constraint transactions_currency_check check (currency in ('PLN', 'EUR'));

comment on column public.transactions.currency is
  'Waluta kwoty w kolumnie amount: PLN (domyślnie) albo EUR';
comment on column public.transactions.amount_pln is
  'Równowartość amount w złotych (kurs średni NBP z dnia operacji); dla PLN równa amount';

-- 2. Rachunki stałe – ta sama para kolumn, bo rachunek może być wystawiany w euro.
alter table public.recurring_bills
  add column if not exists currency text not null default 'PLN';
alter table public.recurring_bills
  add column if not exists amount_pln numeric;

update public.recurring_bills set amount_pln = amount where amount_pln is null;

alter table public.recurring_bills
  alter column amount_pln set default 0;
alter table public.recurring_bills
  alter column amount_pln set not null;

alter table public.recurring_bills
  drop constraint if exists recurring_bills_currency_check;
alter table public.recurring_bills
  add constraint recurring_bills_currency_check check (currency in ('PLN', 'EUR'));

comment on column public.recurring_bills.currency is
  'Waluta kwoty w kolumnie amount: PLN (domyślnie) albo EUR';
comment on column public.recurring_bills.amount_pln is
  'Równowartość amount w złotych (kurs średni NBP z dnia terminu); dla PLN równa amount';
