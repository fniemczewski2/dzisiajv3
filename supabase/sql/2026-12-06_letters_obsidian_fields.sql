-- Pisma: pola zgodne z notatkami wtyczki Obsidiana „Zeszyt – pisma” (synchronizacja dwukierunkowa).
--
-- issue_date pozostaje datą pisma (z niej sygnatura); nowa sent_date to data złożenia (wysłania) – od niej liczy się
-- termin odpowiedzi (art. 57 KPA), a gdy jej brak – od issue_date (dotychczasowe zachowanie).
-- status: szkic → wysłane → odpowiedź → zamknięte; istniejące pisma dostają „wysłane” (były rejestrem złożonych pism).
-- Przypomnienia o terminie (process-notifications) obejmują tylko status „wysłane”. Plik odpowiedzi ustawia status
-- „odpowiedź” (trigger letter_attachments_mark_answered).
--
-- Skrypt idempotentny, bez zmian w RLS (nowe kolumny w istniejącej tabeli).

begin;

alter table public.letters
  add column if not exists status text not null default 'wysłane',
  add column if not exists sent_date date,
  add column if not exists response_received_date date,
  add column if not exists term_id text,
  add column if not exists title text,
  add column if not exists subtitle text,
  add column if not exists case_number text,
  add column if not exists issue_place text,
  add column if not exists sender text,
  add column if not exists channel text,
  add column if not exists enclosures text[] not null default '{}',
  add column if not exists copies_to text[] not null default '{}';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'letters_status_check') then
    alter table public.letters
      add constraint letters_status_check check (status in ('szkic', 'wysłane', 'odpowiedź', 'zamknięte'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'letters_text_lengths') then
    alter table public.letters
      add constraint letters_text_lengths check (
        coalesce(length(title), 0) <= 200
        and coalesce(length(subtitle), 0) <= 300
        and coalesce(length(case_number), 0) <= 100
        and coalesce(length(issue_place), 0) <= 100
        and coalesce(length(sender), 0) <= 200
        and coalesce(length(channel), 0) <= 50
        and coalesce(length(term_id), 0) <= 50
        and coalesce(array_length(enclosures, 1), 0) <= 30
        and coalesce(array_length(copies_to, 1), 0) <= 30
      );
  end if;
end $$;

-- Istniejące pisma: data złożenia = data pisma (tak była dotąd rozumiana issue_date).
update public.letters set sent_date = issue_date where sent_date is null and status <> 'szkic';

-- Dodanie pliku odpowiedzi (aplikacja, API Obsidiana) → status „odpowiedź” i data otrzymania.
create or replace function public.letters_mark_answered()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.kind = 'response' then
    update public.letters
    set status = 'odpowiedź',
        response_received_date = coalesce(response_received_date, current_date)
    where id = new.letter_id
      and status in ('szkic', 'wysłane');
  end if;
  return new;
end;
$$;

drop trigger if exists letter_attachments_mark_answered on public.letter_attachments;
create trigger letter_attachments_mark_answered
  after insert on public.letter_attachments
  for each row execute function public.letters_mark_answered();

-- Pisma z odpowiedzią w załącznikach → status „odpowiedź”.
update public.letters l
set status = 'odpowiedź'
where status = 'wysłane'
  and exists (select 1 from public.letter_attachments a where a.letter_id = l.id and a.kind = 'response');

commit;
