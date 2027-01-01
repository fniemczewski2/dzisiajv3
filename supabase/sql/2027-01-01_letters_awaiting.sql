-- Pisma oczekujące na odpowiedź: ustawienie „pokazuj na górze listy” oraz automatyczne uzupełnianie daty
-- odpowiedzi, gdy do sprawy trafia pismo przychodzące. Uruchomić przed wdrożeniem. Idempotentny.

begin;

alter table public.settings
  add column if not exists letters_awaiting_first boolean not null default false;

create or replace function public.letters_mark_replied()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  -- Odpowiedź dotyczy ostatniego wcześniejszego pisma wychodzącego w sprawie.
  update public.letters
  set response_received_date = new.issue_date, status = 'odpowiedź'
  where id = (
      select id from public.letters
      where case_id = new.case_id and user_id = new.user_id and direction = 'out'
        and case_item_number < new.case_item_number
      order by case_item_number desc
      limit 1
    )
    and response_received_date is null
    and status = 'wysłane'
    and sent_date <= new.issue_date;
  return null;
end;
$$;

drop trigger if exists letters_mark_replied on public.letters;
create trigger letters_mark_replied
  after insert on public.letters
  for each row when (new.direction = 'in' and new.case_id is not null)
  execute function public.letters_mark_replied();

commit;
