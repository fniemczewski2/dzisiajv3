-- Pisma jako sprawy: sygnatura przechodzi na sprawę, a pisma w jej ramach dostają numer kolejny
-- (1.12.2026.U, potem 1.12.2026.U/2, /3). Dochodzi adres do dosyłania pism pocztą (prefiks s-)
-- z listą dozwolonych nadawców.
--
-- Zgodność wstecz jest tu warunkiem, a nie wygodą: sygnatury widnieją na pismach już wysłanych do
-- organów, więc migracja ich nie zmienia. Każde istniejące pismo staje się jednoosobową sprawą
-- o tej samej sygnaturze, a pismo pierwsze w sprawie zachowuje sygnaturę bez przyrostka.
--
-- Skrypt idempotentny.

begin;

create table if not exists public.letter_cases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category text not null,
  category_other text,
  category_code text,
  sequence_number integer not null,
  sequence_year integer not null,
  signature text not null,
  recipient text not null default '',
  title text,
  status text not null default 'wysłane',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint letter_cases_status_check check (status in ('szkic', 'wysłane', 'odpowiedź', 'zamknięte')),
  constraint letter_cases_signature_unique unique (user_id, signature)
);

create index if not exists letter_cases_user_created_idx on public.letter_cases (user_id, created_at desc);

alter table public.letter_cases enable row level security;

drop policy if exists letter_cases_select_own on public.letter_cases;
create policy letter_cases_select_own on public.letter_cases
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists letter_cases_insert_own on public.letter_cases;
create policy letter_cases_insert_own on public.letter_cases
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists letter_cases_update_own on public.letter_cases;
create policy letter_cases_update_own on public.letter_cases
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists letter_cases_delete_own on public.letter_cases;
create policy letter_cases_delete_own on public.letter_cases
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Pismo należy do sprawy i ma w niej numer kolejny.
alter table public.letters
  add column if not exists case_id uuid references public.letter_cases (id) on delete cascade,
  add column if not exists case_item_number integer;

create index if not exists letters_case_idx on public.letters (case_id, case_item_number);

-- Sygnatura sprawy: kolejny numer w roku dla danego konta, format n.mm.rrrr.KOD.
-- UWAGA: numerowanie jest per konto i rok (nie per kategoria) – sprawdź to na swoich danych przed
-- uruchomieniem, bo dotychczasowy trigger pism nie jest wersjonowany w repozytorium.
create or replace function public.compute_case_signature()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_year integer;
  v_month text;
  v_code text;
begin
  if new.signature is not null and new.signature <> '' then
    return new;
  end if;
  v_year := coalesce(new.sequence_year, extract(year from current_date)::integer);
  v_month := to_char(current_date, 'MM');
  v_code := coalesce(nullif(new.category_code, ''), 'X');

  select coalesce(max(sequence_number), 0) + 1 into new.sequence_number
  from public.letter_cases
  where user_id = new.user_id and sequence_year = v_year;

  new.sequence_year := v_year;
  new.signature := new.sequence_number || '.' || v_month || '.' || v_year || '.' || v_code;
  return new;
end;
$$;

drop trigger if exists letter_cases_signature on public.letter_cases;
create trigger letter_cases_signature
  before insert on public.letter_cases
  for each row execute function public.compute_case_signature();

-- Numer pisma w sprawie i jego sygnatura. Nazwa triggera zaczyna się na „z”, żeby wykonał się po
-- dotychczasowym triggerze sygnatury pism (kolejność triggerów BEFORE idzie po nazwie) i nadpisał
-- jego wynik tylko dla pism przypisanych do sprawy.
create or replace function public.compute_letter_case_number()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_case_signature text;
begin
  if new.case_id is null then
    return new;
  end if;
  select signature into v_case_signature from public.letter_cases where id = new.case_id;
  if v_case_signature is null then
    return new;
  end if;
  if new.case_item_number is null then
    select coalesce(max(case_item_number), 0) + 1 into new.case_item_number
    from public.letters
    where case_id = new.case_id;
  end if;
  -- Pierwsze pismo w sprawie zachowuje sygnaturę sprawy bez przyrostka: tak wyglądają pisma
  -- wysłane przed tą zmianą i ich numery widnieją w korespondencji z organami.
  new.signature := case when new.case_item_number <= 1 then v_case_signature
                        else v_case_signature || '/' || new.case_item_number end;
  return new;
end;
$$;

drop trigger if exists z_letters_case_number on public.letters;
create trigger z_letters_case_number
  before insert on public.letters
  for each row execute function public.compute_letter_case_number();

-- Każde istniejące pismo staje się sprawą o tej samej sygnaturze.
with nowe as (
  insert into public.letter_cases (
    user_id, category, category_other, category_code, sequence_number, sequence_year,
    signature, recipient, title, status, created_at, updated_at
  )
  select l.user_id, l.category, l.category_other, l.category_code, l.sequence_number, l.sequence_year,
         l.signature, l.recipient, l.title, l.status, l.created_at, l.updated_at
  from public.letters l
  where l.case_id is null
  returning id, user_id, signature
)
update public.letters l
set case_id = n.id, case_item_number = 1
from nowe n
where l.user_id = n.user_id and l.signature = n.signature and l.case_id is null;

-- Adres do dosyłania pism pocztą: ten sam mechanizm co przekierowania (prefiks s-),
-- plus lista dozwolonych nadawców. Pusta lista oznacza: przyjmuj od każdego.
alter table public.mail_forwarding_addresses
  add column if not exists allowed_senders text[] not null default '{}';

-- Rodzaj „letters” musi być dopuszczony przez ograniczenie kind (patrz 2026-12-13_forwarding_kind_letters.sql).
alter table public.mail_forwarding_addresses
  drop constraint if exists mail_forwarding_addresses_kind_check;

alter table public.mail_forwarding_addresses
  add constraint mail_forwarding_addresses_kind_check
  check (kind in ('mail', 'tickets', 'letters'));

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'mail_forwarding_allowed_senders_check') then
    alter table public.mail_forwarding_addresses
      add constraint mail_forwarding_allowed_senders_check
      check (coalesce(array_length(allowed_senders, 1), 0) <= 50);
  end if;
end $$;

commit;
