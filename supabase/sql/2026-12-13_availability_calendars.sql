-- supabase/sql/2026-12-13_availability_calendars.sql
-- Kalendarze niedostępności: wydarzenia dostają status „Pokaż jako”, kalendarz zewnętrzny można oznaczyć
-- jako kalendarz niedostępności (nie jest pokazywany w aplikacji, trafiają do niego wpisy „Nieobecność”),
-- a wysłane wpisy są zapamiętywane, żeby dało się je później zmienić i usunąć.

-- 1. Status wydarzenia. Domyślnie „niedostępny” – tak samo traktowane są wiersze sprzed migracji.
alter table public.events
  add column if not exists show_as text not null default 'busy';

alter table public.events
  drop constraint if exists events_show_as_check;
alter table public.events
  add constraint events_show_as_check check (show_as in ('busy', 'free'));

comment on column public.events.show_as is
  'busy = niedostępny (domyślnie), free = dostępny; „free” pomijamy w kalendarzach niedostępności';

-- 2. Oznaczenie kalendarza zewnętrznego jako kalendarza niedostępności.
alter table public.connected_calendars
  add column if not exists availability_only boolean not null default false;

comment on column public.connected_calendars.availability_only is
  'Kalendarz niedostępności: wydarzeń z niego nie importujemy, wysyłamy do niego wpisy „Nieobecność”';

-- 3. Wpisy „Nieobecność” wysłane do kalendarzy niedostępności (jeden wiersz = jeden zakres dni).
create table if not exists public.availability_blocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  calendar_id uuid not null references public.connected_calendars (id) on delete cascade,
  -- Identyfikator wpisu u dostawcy (Google / Outlook); pozwala go zmienić i usunąć.
  remote_event_id text not null,
  start_date date not null,
  -- Dzień ostatni włącznie (w Google koniec wydarzenia całodniowego jest rozłączny – przeliczamy przy wysyłce).
  end_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint availability_blocks_range_check check (end_date >= start_date),
  constraint availability_blocks_unique unique (calendar_id, start_date)
);

create index if not exists availability_blocks_user_idx on public.availability_blocks (user_id, start_date);

alter table public.availability_blocks enable row level security;

drop policy if exists availability_blocks_own on public.availability_blocks;
create policy availability_blocks_own on public.availability_blocks
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 4. Wydarzenia zaimportowane z kalendarza, który stał się kalendarzem niedostępności, nie mają już
--    prawa pokazywać się w aplikacji – usuwamy je razem z oznaczeniem kalendarza (import ich nie doda).
delete from public.events e
  using public.connected_calendars c
 where e.calendar_id = c.id
   and c.availability_only
   and e.google_event_id is not null;
