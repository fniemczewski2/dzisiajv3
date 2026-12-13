-- Data obejrzenia filmu lub serialu. Dotąd podsumowanie roku brało rok z `updated_at`
-- (data ostatniej zmiany wpisu), co przypisywało pozycję do złego roku po każdej poprawce.
-- Skrypt idempotentny. Uruchomić PRZED wdrożeniem aplikacji – zapytania wybierają
-- nową kolumnę wprost (lib/db/columns.ts).

begin;

alter table public.movies
  add column if not exists watched_at date;

-- Dane historyczne: dla pozycji już oznaczonych jako obejrzane przyjmujemy datę ostatniej zmiany.
-- To jedyne przybliżenie, jakim dysponujemy; od teraz data bierze się z momentu oznaczenia.
update public.movies
set watched_at = (updated_at at time zone 'Europe/Warsaw')::date
where watched is true and watched_at is null;

-- Datę ustawia baza, niezależnie od tego, którędy wiersz jest zmieniany (aplikacja, import, SQL).
-- Zapisana wcześniej data nie jest nadpisywana – użytkownik może ją poprawić.
create or replace function public.set_movie_watched_at()
returns trigger
language plpgsql
as $$
begin
  if new.watched is true then
    if new.watched_at is null then
      new.watched_at := (now() at time zone 'Europe/Warsaw')::date;
    end if;
  else
    new.watched_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists movies_watched_at on public.movies;
create trigger movies_watched_at
  before insert or update of watched, watched_at on public.movies
  for each row execute function public.set_movie_watched_at();

commit;
