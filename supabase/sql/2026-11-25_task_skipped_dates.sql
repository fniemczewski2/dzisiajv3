-- Odwołanie pojedynczego terminu zadania cyklicznego – odpowiednik event_overrides.canceled dla zadań.
-- Dni zapisujemy jako „yyyy-MM-dd”; reguła i kotwica (recurrence_anchor) zostają bez zmian,
-- więc kolejne wystąpienia wypadają tam, gdzie dotąd.
--
-- Skrypt idempotentny.

begin;

alter table public.tasks
  add column if not exists skipped_dates text[] not null default '{}';

commit;
