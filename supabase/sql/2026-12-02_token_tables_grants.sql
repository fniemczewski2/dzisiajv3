-- Ograniczenie dostępu przeglądarki do tabel z tokenami OAuth.
--
-- Problem: `connected_calendars` i `mail_accounts` miały pełne `grant` dla roli `authenticated`,
-- więc zalogowana osoba mogła odczytać własne kolumny `access_token` i `refresh_token` wprost
-- z przeglądarki (RLS ogranicza wiersze, nie kolumny). Tokeny są wprawdzie szyfrowane
-- (lib/server/tokenCrypto.ts), ale nie ma powodu, by w ogóle opuszczały serwer.
--
-- Rozwiązanie: granty kolumnowe. RLS zostaje bez zmian, a klucz `service_role` (trasy /api/**)
-- omija granty, więc synchronizacja kalendarzy i poczty działa jak dotąd.
--
-- Zakres kolumn wynika z zapytań klienta:
--   hooks/db/useConnectedCalendars.ts, hooks/db/useCalendarProviders.ts, hooks/useMeetingPollStats.ts,
--   components/calendar/EventForm.tsx, lib/calendarExport.ts (odczyt),
--   hooks/db/useConnectedCalendars.ts (dodanie kalendarza z konta).
-- Zmiana zapytania klienta o kolumnę spoza tej listy skończy się błędem 42501 – wtedy trzeba
-- świadomie dopisać kolumnę tutaj (i nigdy nie dopisywać kolumn z tokenami).
--
-- Skrypt idempotentny.

begin;

-- connected_calendars: klient czyta metadane i zakłada wiersz dla kalendarza; nigdy nie czyta tokenów.
revoke all on public.connected_calendars from authenticated, anon;
grant select (
  id, user_id, provider, account_email, google_calendar_id, calendar_name, expires_at, sync_error, created_at
) on public.connected_calendars to authenticated;
grant insert (user_id, provider, account_email, google_calendar_id, calendar_name) on public.connected_calendars to authenticated;
grant delete on public.connected_calendars to authenticated;

-- mail_accounts i adresy przekierowania: obsługiwane wyłącznie przez trasy /api/mail/** (service_role).
revoke all on public.mail_accounts from authenticated, anon;
revoke all on public.mail_forwarding_addresses from authenticated, anon;

commit;
