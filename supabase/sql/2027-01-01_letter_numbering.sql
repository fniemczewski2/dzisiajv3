-- Pisma: karta sprawy z wymianą pism w obu kierunkach. Sprawa nosi sygnaturę n.mm.rrrr.KOD, każde pismo
-- ma przyrostek -1, -2… Jeden licznik (konto + rok pisma), sprawa zakładana dla każdego nowego pisma.
-- Pola do synchronizacji z Gmailem i sygnatury obce. Sygnatur spraw nie zmienia; pisma dostają przyrostek.
-- Idempotentny. Wymaga 2026-12-10_letter_cases.sql.

begin;

alter table public.letter_cases
  add column if not exists external_refs text[] not null default '{}',
  add column if not exists gmail_thread_ids text[] not null default '{}';

alter table public.letters
  add column if not exists direction text not null default 'out',
  add column if not exists gmail_message_id text;

alter table public.letters drop constraint if exists letters_direction_check;
alter table public.letters add constraint letters_direction_check check (direction in ('out', 'in'));
create unique index if not exists letters_user_gmail_key
  on public.letters (user_id, gmail_message_id) where gmail_message_id is not null;

-- Pisma w jednej sprawie współdzielą numer sprawy, więc unikalna jest sygnatura, nie numer.
alter table public.letters drop constraint if exists letters_unique_signature_slot;
create unique index if not exists letters_user_signature_key on public.letters (user_id, signature);

create or replace function public.compute_letter_signature()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_code text;
  v_year integer := extract(year from new.issue_date)::integer;
  v_case public.letter_cases%rowtype;
  v_signature text;
begin
  v_code := case new.category
    when 'UDIP' then 'U'
    when 'Wniosek' then 'A'
    when 'Skarga' then 'S'
    when 'Wykroczenie drogowe' then 'RD'
    when 'Wykroczenie' then 'W'
    when 'Przestępstwo' then 'K'
    else new.category_code
  end;
  if v_code is null or length(trim(v_code)) = 0 then
    raise exception 'category_code jest wymagany dla kategorii "Inne"';
  end if;
  new.category_code := v_code;

  if new.case_id is not null then
    -- Blokada wiersza sprawy serializuje numery pism.
    select * into v_case from public.letter_cases
    where id = new.case_id and user_id = new.user_id
    for update;
    if not found then
      raise exception 'Nie znaleziono sprawy';
    end if;
    select coalesce(max(case_item_number), 0) + 1 into new.case_item_number
    from public.letters where case_id = new.case_id;
    new.sequence_number := v_case.sequence_number;
    new.sequence_year := v_case.sequence_year;
    new.signature := v_case.signature || '-' || new.case_item_number;
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtext(new.user_id::text || ':' || v_year::text));
  select greatest(
    coalesce((select max(sequence_number) from public.letters
              where user_id = new.user_id and sequence_year = v_year), 0),
    coalesce((select max(sequence_number) from public.letter_cases
              where user_id = new.user_id and sequence_year = v_year), 0)
  ) + 1 into new.sequence_number;
  new.sequence_year := v_year;
  v_signature := new.sequence_number || '.' || to_char(new.issue_date, 'MM') || '.' || v_year || '.' || v_code;

  insert into public.letter_cases (
    user_id, category, category_other, category_code, sequence_number, sequence_year,
    signature, recipient, title, status
  ) values (
    new.user_id, new.category, new.category_other, v_code, new.sequence_number, v_year,
    v_signature, new.recipient, new.title, new.status
  ) returning id into new.case_id;
  new.case_item_number := 1;
  new.signature := v_signature || '-1';
  return new;
end;
$$;

drop trigger if exists z_letters_case_number on public.letters;
drop function if exists public.compute_letter_case_number();

-- Pisma bez sprawy: sprawa o tej samej sygnaturze.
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

-- Istniejące pisma dostają przyrostek numeru w sprawie.
update public.letters l
set signature = c.signature || '-' || coalesce(l.case_item_number, 1)
from public.letter_cases c
where l.case_id = c.id
  and l.signature <> c.signature || '-' || coalesce(l.case_item_number, 1);

commit;
