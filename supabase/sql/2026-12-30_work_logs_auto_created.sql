-- Znacznik wpisu czasu pracy utworzonego automatycznie (Skrót → /api/worklogs/auto). Zostaje po zmianie opisu,
-- dzięki czemu wieczorna lista kontrolna może odhaczyć uzupełniony wpis zamiast go gubić.
-- Uruchom w Dashboard → SQL Editor. Skrypt można uruchomić wielokrotnie.

alter table public.work_logs add column if not exists auto_created boolean not null default false;

update public.work_logs set auto_created = true where description = 'Wpis automatyczny' and not auto_created;

create or replace function public.mark_auto_work_log()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.description = 'Wpis automatyczny' then
    new.auto_created := true;
  end if;
  return new;
end;
$$;

drop trigger if exists work_logs_mark_auto on public.work_logs;
create trigger work_logs_mark_auto
  before insert on public.work_logs
  for each row execute function public.mark_auto_work_log();
