-- Powiadomienia: własne progi i godziny.
--
-- Dotąd godziny i progi były zapisane w kodzie (nawodnienie: 9–18, progi 0/1,0/1,5 l), a cele dzienne
-- (kroki, wydatki) nie miały powiadomień wcale. Teraz użytkownik wybiera do pięciu pełnych godzin
-- dla każdego typu, więc cron może chodzić raz na godzinę zamiast co minutę.
--
-- Skrypt idempotentny.

begin;

alter table public.settings
  -- Cel dzienny wody w litrach; kroki i limit wydatków mają już własne kolumny.
  add column if not exists water_goal_l numeric,
  -- Pełne godziny (0–23), maksymalnie pięć na typ.
  add column if not exists notif_water_hours smallint[],
  add column if not exists notif_steps boolean default false,
  add column if not exists notif_steps_hours smallint[],
  add column if not exists notif_spending boolean default false,
  add column if not exists notif_spending_hours smallint[],
  -- Pociągi: peron, opóźnienie i odwołanie sprawdzane bez otwierania aplikacji.
  add column if not exists notif_trains boolean default true;

-- Dotychczasowe zachowanie nawodnienia jako wartości startowe.
update public.settings
set notif_water_hours = '{10,14,18}'
where notif_water_hours is null;

update public.settings
set water_goal_l = 2
where water_goal_l is null;

commit;
