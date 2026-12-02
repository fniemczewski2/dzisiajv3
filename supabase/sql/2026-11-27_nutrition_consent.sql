-- Wyraźna zgoda na przetwarzanie danych żywieniowych (art. 9 ust. 2 lit. a RODO).
--
-- Zgoda jest wersjonowana: zmiana zakresu przetwarzania podnosi wersję w kodzie
-- (config/constants.ts → NUTRITION_CONSENT_VERSION), a użytkownik proszony jest o nią ponownie.
-- Cofnięcie zgody = usunięcie wiersza (endpoint DELETE), co kasuje też profil.
--
-- Skrypt idempotentny.

begin;

alter table public.diet_profiles
  add column if not exists consent_version text,
  add column if not exists consent_at timestamptz;

commit;
